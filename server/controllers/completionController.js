
const Gig = require('../models/Gig');
const Progress = require('../models/Progress');
const Notification = require('../models/Notification');

const requestCompletion = async (req, res) => {
    try {
        const gig = await Gig.findById(req.params.id).populate(
            'client assignedFreelancer'
        );

        if (!gig) {
            return res.status(404).json({
                success: false,
                message: 'Gig not found',
            });
        }

        if (
            !gig.assignedFreelancer ||
            gig.assignedFreelancer._id.toString() !== req.user._id.toString()
        ) {
            return res.status(403).json({
                success: false,
                message: 'Only the assigned freelancer can request completion',
            });
        }

        if (gig.status !== 'in_progress') {
            return res.status(400).json({
                success: false,
                message: 'Only in-progress gigs can request completion',
            });
        }

        if (gig.completionRequestedAt) {
            return res.status(400).json({
                success: false,
                message: 'Completion has already been requested',
            });
        }

        const progress = await Progress.findOne({ gig: gig._id });

        if (
            !progress ||
            progress.tasks.length === 0 ||
            !progress.tasks.every((task) => task.completed) ||
            progress.completionPercentage !== 100
        ) {
            return res.status(400).json({
                success: false,
                message: 'Complete all project tasks before requesting completion',
            });
        }

        gig.completionRequestedAt = new Date();
        gig.completionRequestMessage =
            typeof req.body.message === 'string'
                ? req.body.message.trim().slice(0, 1000)
                : '';

        await gig.save();

        await Notification.notify({
            userId: gig.client._id,
            type: 'completion_requested',
            title: 'Project completion requested',
            message: `${gig.assignedFreelancer.name || 'Your freelancer'} has requested completion approval for "${gig.title}".`,
            link: '/dashboard',
            metadata: { gigId: gig._id },
        });

        return res.status(200).json({
            success: true,
            message: 'Completion request sent to the client',
            gig,
        });
    } catch (error) {
        console.error('Request completion error:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to request completion',
        });
    }
};

const approveCompletion = async (req, res) => {
    try {
        const gig = await Gig.findById(req.params.id).populate(
            'client assignedFreelancer'
        );

        if (!gig) {
            return res.status(404).json({
                success: false,
                message: 'Gig not found',
            });
        }

        if (gig.client._id.toString() !== req.user._id.toString()) {
            return res.status(403).json({
                success: false,
                message: 'Only the client can approve completion',
            });
        }

        if (gig.status !== 'in_progress' || !gig.completionRequestedAt) {
            return res.status(400).json({
                success: false,
                message: 'There is no pending completion request',
            });
        }

        gig.status = 'completed';
        gig.completedAt = new Date();
        gig.completedBy = req.user._id;

        await gig.save();

        if (gig.assignedFreelancer) {
            await Notification.notify({
                userId: gig.assignedFreelancer._id,
                type: 'completion_approved',
                title: 'Project completion approved',
                message: `The client approved completion of "${gig.title}". You can now receive a review.`,
                link: '/dashboard',
                metadata: { gigId: gig._id },
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Project completion approved',
            gig,
        });
    } catch (error) {
        console.error('Approve completion error:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to approve completion',
        });
    }
};

module.exports = {
    requestCompletion,
    approveCompletion,
};
