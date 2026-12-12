const Proposal = require('../models/Proposal');
const Gig = require('../models/Gig');
const Notification = require('../models/Notification');

exports.submitProposal = async (req, res, next) => {
  try {
    const { gigId, coverLetter, bidAmount, estimatedDays, proposedMilestones } = req.body;
    if (!gigId || !coverLetter || !bidAmount || !estimatedDays) {
      return res.status(400).json({
        success: false,
        message: 'gigId, coverLetter, bidAmount, and estimatedDays are required',
      });
    }

    const gig = await Gig.findById(gigId).populate('client', 'name email');
    if (!gig) return res.status(404).json({ success: false, message: 'Gig not found' });
    if (gig.status !== 'open' || gig.approvalStatus !== 'approved') {
      return res.status(400).json({ success: false, message: 'Gig is not open for proposals' });
    }

    const proposal = await Proposal.create({
      gig: gigId,
      freelancer: req.user._id,
      coverLetter,
      bidAmount: Number(bidAmount),
      estimatedDays: Number(estimatedDays),
      proposedMilestones: Array.isArray(proposedMilestones) ? proposedMilestones : [],
      negotiationHistory: [
        {
          sender: req.user._id,
          role: 'freelancer',
          amount: Number(bidAmount),
          message: 'Initial bid submitted',
        },
      ],
    });

    await Gig.findByIdAndUpdate(gigId, { $inc: { applicantsCount: 1 } });

    await Notification.notify({
      userId: gig.client._id,
      email: gig.client.email,
      type: 'proposal_received',
      title: 'New Proposal Received',
      message: `${req.user.name} submitted a bid of ₹${bidAmount} for "${gig.title}".`,
      link: `/gigs/${gig._id}`,
      sendMail: true,
    });

    res.status(201).json({ success: true, proposal });
  } catch (err) {
    next(err);
  }
};

exports.getGigProposals = async (req, res, next) => {
  try {
    const gig = await Gig.findById(req.params.gigId);
    if (!gig) return res.status(404).json({ success: false, message: 'Gig not found' });

    if (String(gig.client) !== String(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized to view proposals' });
    }

    const proposals = await Proposal.find({ gig: req.params.gigId })
      .populate('freelancer', 'name email avatar')
      .sort({ createdAt: -1 });

    res.json({ success: true, proposals });
  } catch (err) {
    next(err);
  }
};

exports.getMyProposals = async (req, res, next) => {
  try {
    const proposals = await Proposal.find({ freelancer: req.user._id })
      .populate({
        path: 'gig',
        populate: { path: 'client', select: 'name avatar email' },
      })
      .sort({ createdAt: -1 });

    res.json({ success: true, proposals });
  } catch (err) {
    next(err);
  }
};

exports.negotiateProposal = async (req, res, next) => {
  try {
    const { amount, message } = req.body;
    if (!amount || Number(amount) <= 0) {
      return res.status(400).json({ success: false, message: 'Valid counter amount is required' });
    }

    const proposal = await Proposal.findById(req.params.id)
      .populate('gig')
      .populate('freelancer', 'name email');
    if (!proposal) return res.status(404).json({ success: false, message: 'Proposal not found' });

    const isClient = String(proposal.gig.client) === String(req.user._id);
    const isFreelancer = String(proposal.freelancer._id) === String(req.user._id);
    if (!isClient && !isFreelancer) {
      return res.status(403).json({ success: false, message: 'Not authorized to negotiate' });
    }

    if (['accepted', 'rejected', 'withdrawn'].includes(proposal.status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot negotiate a ${proposal.status} proposal`,
      });
    }

    proposal.bidAmount = Number(amount);
    proposal.status = 'negotiating';
    proposal.negotiationHistory.push({
      sender: req.user._id,
      role: isClient ? 'client' : 'freelancer',
      amount: Number(amount),
      message: message || `Counter-offer: ₹${amount}`,
    });
    await proposal.save();

    const notifyTarget = isClient ? proposal.freelancer._id : proposal.gig.client;
    await Notification.notify({
      userId: notifyTarget,
      type: 'proposal_negotiating',
      title: 'Proposal Counter-Offer',
      message: `${req.user.name} proposed ₹${amount} on "${proposal.gig.title}".`,
      link: isClient ? '/dashboard/proposals' : `/gigs/${proposal.gig._id}`,
    });

    res.json({ success: true, proposal });
  } catch (err) {
    next(err);
  }
};

exports.acceptProposal = async (req, res, next) => {
  try {
    const proposal = await Proposal.findById(req.params.id)
      .populate('gig')
      .populate('freelancer', 'name email');
    if (!proposal) return res.status(404).json({ success: false, message: 'Proposal not found' });

    if (String(proposal.gig.client) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only the gig client can accept' });
    }

    if (proposal.gig.status !== 'open') {
      return res.status(400).json({ success: false, message: 'Gig is no longer open' });
    }

    proposal.status = 'accepted';
    await proposal.save();

    // Reject remaining pending/negotiating proposals on this gig
    await Proposal.updateMany(
      { gig: proposal.gig._id, _id: { $ne: proposal._id }, status: { $in: ['pending', 'negotiating'] } },
      { status: 'rejected' }
    );

    const gigUpdate = {
      assignedFreelancer: proposal.freelancer._id,
      acceptedProposal: proposal._id,
      status: 'in_progress',
    };
    if (
      proposal.gig.milestones.length === 0 &&
      proposal.proposedMilestones &&
      proposal.proposedMilestones.length > 0
    ) {
      gigUpdate.milestones = proposal.proposedMilestones;
    } else if (proposal.gig.milestones.length === 0) {
      gigUpdate.milestones = [
        {
          title: 'Project Completion Milestone',
          description: proposal.gig.title,
          amount: proposal.bidAmount,
          status: 'pending',
        },
      ];
    }

    const updatedGig = await Gig.findByIdAndUpdate(proposal.gig._id, gigUpdate, { new: true });

    await Notification.notify({
      userId: proposal.freelancer._id,
      email: proposal.freelancer.email,
      type: 'proposal_accepted',
      title: 'Proposal Accepted!',
      message: `Your proposal for "${proposal.gig.title}" at ₹${proposal.bidAmount} was accepted!`,
      link: `/gigs/${proposal.gig._id}`,
      sendMail: true,
    });

    res.json({ success: true, proposal, gig: updatedGig });
  } catch (err) {
    next(err);
  }
};

exports.rejectProposal = async (req, res, next) => {
  try {
    const proposal = await Proposal.findById(req.params.id).populate('gig');
    if (!proposal) return res.status(404).json({ success: false, message: 'Proposal not found' });
    if (String(proposal.gig.client) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only the gig client can reject' });
    }

    proposal.status = 'rejected';
    await proposal.save();

    await Notification.notify({
      userId: proposal.freelancer,
      type: 'proposal_rejected',
      title: 'Proposal Update',
      message: `Your proposal for "${proposal.gig.title}" was declined.`,
      link: '/dashboard/proposals',
    });

    res.json({ success: true, proposal });
  } catch (err) {
    next(err);
  }
};

exports.withdrawProposal = async (req, res, next) => {
  try {
    const proposal = await Proposal.findById(req.params.id);
    if (!proposal) return res.status(404).json({ success: false, message: 'Proposal not found' });
    if (String(proposal.freelancer) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }
    if (proposal.status === 'accepted') {
      return res.status(400).json({ success: false, message: 'Cannot withdraw an accepted proposal' });
    }

    proposal.status = 'withdrawn';
    await proposal.save();
    res.json({ success: true, proposal });
  } catch (err) {
    next(err);
  }
};
