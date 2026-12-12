const Dispute = require('../models/Dispute');
const Gig = require('../models/Gig');
const Payment = require('../models/Payment');
const Freelancer = require('../models/Freelancer');
const AdminLog = require('../models/AdminLog');
const Notification = require('../models/Notification');
const { uploadFileToCloud } = require('../middleware/uploadMiddleware');

exports.raiseDispute = async (req, res, next) => {
  try {
    const { gigId, paymentId, category, reason, description } = req.body;
    if (!gigId || !reason || !description) {
      return res.status(400).json({
        success: false,
        message: 'gigId, reason, and description are required',
      });
    }

    const gig = await Gig.findById(gigId);
    if (!gig) return res.status(404).json({ success: false, message: 'Gig not found' });

    const isClient = String(gig.client) === String(req.user._id);
    const isFreelancer = String(gig.assignedFreelancer) === String(req.user._id);
    if (!isClient && !isFreelancer) {
      return res.status(403).json({ success: false, message: 'Only gig participants can dispute' });
    }

    const againstUser = isClient ? gig.assignedFreelancer : gig.client;
    if (!againstUser) {
      return res.status(400).json({ success: false, message: 'No counterparty assigned to gig' });
    }

    const dispute = await Dispute.create({
      gig: gigId,
      payment: paymentId || null,
      raisedBy: req.user._id,
      againstUser,
      category: category || 'payment',
      reason,
      description,
      messages: [
        {
          sender: req.user._id,
          role: req.user.role,
          text: `Dispute opened: ${reason} — ${description}`,
        },
      ],
    });

    gig.status = 'disputed';
    await gig.save();

    if (paymentId) {
      await Payment.findByIdAndUpdate(paymentId, { status: 'disputed' });
    }

    await Notification.notify({
      userId: againstUser,
      type: 'dispute_update',
      title: 'Dispute Raised on Contract',
      message: `${req.user.name} raised a dispute on "${gig.title}": ${reason}`,
      link: '/dashboard/disputes',
    });

    res.status(201).json({ success: true, dispute });
  } catch (err) {
    next(err);
  }
};

exports.getMyDisputes = async (req, res, next) => {
  try {
    const query =
      req.user.role === 'admin'
        ? {}
        : { $or: [{ raisedBy: req.user._id }, { againstUser: req.user._id }] };

    const disputes = await Dispute.find(query)
      .populate('gig', 'title status')
      .populate('raisedBy', 'name email role')
      .populate('againstUser', 'name email role')
      .populate('payment', 'amount netAmount status')
      .sort({ createdAt: -1 });

    res.json({ success: true, disputes });
  } catch (err) {
    next(err);
  }
};

exports.getDisputeById = async (req, res, next) => {
  try {
    const dispute = await Dispute.findById(req.params.id)
      .populate('gig', 'title status')
      .populate('raisedBy', 'name email role')
      .populate('againstUser', 'name email role')
      .populate('payment', 'amount netAmount status')
      .populate('messages.sender', 'name role');

    if (!dispute) return res.status(404).json({ success: false, message: 'Dispute not found' });

    const allowed =
      req.user.role === 'admin' ||
      String(dispute.raisedBy._id) === String(req.user._id) ||
      String(dispute.againstUser._id) === String(req.user._id);
    if (!allowed) return res.status(403).json({ success: false, message: 'Access denied' });

    res.json({ success: true, dispute });
  } catch (err) {
    next(err);
  }
};

exports.uploadEvidence = async (req, res, next) => {
  try {
    const dispute = await Dispute.findById(req.params.id);
    if (!dispute) return res.status(404).json({ success: false, message: 'Dispute not found' });

    const allowed =
      req.user.role === 'admin' ||
      String(dispute.raisedBy) === String(req.user._id) ||
      String(dispute.againstUser) === String(req.user._id);
    if (!allowed) return res.status(403).json({ success: false, message: 'Access denied' });

    if (req.files && req.files.length > 0) {
      for (const file of req.files) {
        const uploaded = await uploadFileToCloud(file, 'skillsphere/disputes');
        dispute.evidence.push({
          name: uploaded.name,
          url: uploaded.url,
          uploadedBy: req.user._id,
        });
      }
    } else if (req.body.url && req.body.name) {
      dispute.evidence.push({
        name: req.body.name,
        url: req.body.url,
        uploadedBy: req.user._id,
      });
    } else {
      return res.status(400).json({ success: false, message: 'Evidence file or URL is required' });
    }

    await dispute.save();
    res.json({ success: true, evidence: dispute.evidence });
  } catch (err) {
    next(err);
  }
};

exports.postMediationMessage = async (req, res, next) => {
  try {
    const { text } = req.body;
    if (!text || !text.trim()) {
      return res.status(400).json({ success: false, message: 'Message text is required' });
    }

    const dispute = await Dispute.findById(req.params.id);
    if (!dispute) return res.status(404).json({ success: false, message: 'Dispute not found' });

    const allowed =
      req.user.role === 'admin' ||
      String(dispute.raisedBy) === String(req.user._id) ||
      String(dispute.againstUser) === String(req.user._id);
    if (!allowed) return res.status(403).json({ success: false, message: 'Access denied' });

    dispute.messages.push({
      sender: req.user._id,
      role: req.user.role,
      text: text.trim(),
    });
    if (req.user.role === 'admin' && dispute.status === 'open') {
      dispute.status = 'under_review';
    }
    await dispute.save();

    res.json({ success: true, messages: dispute.messages });
  } catch (err) {
    next(err);
  }
};

exports.resolveDispute = async (req, res, next) => {
  try {
    const { decision, resolutionNotes, splitPercentage = 50 } = req.body;
    if (!['resolved_refund', 'resolved_release', 'resolved_split', 'closed'].includes(decision)) {
      return res.status(400).json({ success: false, message: 'Invalid resolution decision' });
    }

    const dispute = await Dispute.findById(req.params.id);
    if (!dispute) return res.status(404).json({ success: false, message: 'Dispute not found' });

    dispute.status = decision;
    dispute.resolutionNotes = resolutionNotes || '';
    dispute.splitPercentage = Number(splitPercentage);
    dispute.resolvedBy = req.user._id;
    dispute.resolvedAt = new Date();
    dispute.messages.push({
      sender: req.user._id,
      role: 'admin',
      text: `Admin resolution (${decision}): ${resolutionNotes || 'Final decision applied'}`,
    });
    await dispute.save();

    if (dispute.payment) {
      const payment = await Payment.findById(dispute.payment);
      if (payment) {
        if (decision === 'resolved_refund') {
          payment.status = 'refunded';
          payment.refundedAt = new Date();
          payment.refundReason = resolutionNotes || 'Admin dispute refund';
        } else if (decision === 'resolved_release') {
          payment.status = 'paid_out';
          payment.releasedAt = new Date();
          await Freelancer.findOneAndUpdate(
            { user: payment.freelancer },
            { $inc: { totalEarnings: payment.netAmount } }
          );
        } else if (decision === 'resolved_split') {
          const freelancerShare = Math.round((payment.netAmount * Number(splitPercentage)) / 100);
          payment.status = 'paid_out';
          payment.releasedAt = new Date();
          await Freelancer.findOneAndUpdate(
            { user: payment.freelancer },
            { $inc: { totalEarnings: freelancerShare } }
          );
        }
        await payment.save();
      }
    }

    await Gig.findByIdAndUpdate(dispute.gig, {
      status: decision === 'resolved_refund' ? 'cancelled' : 'completed',
    });

    await AdminLog.create({
      admin: req.user._id,
      action: `DISPUTE_${decision.toUpperCase()}`,
      targetType: 'Dispute',
      targetId: dispute._id,
      details: { resolutionNotes, splitPercentage },
    });

    await Promise.all([
      Notification.notify({
        userId: dispute.raisedBy,
        type: 'dispute_update',
        title: 'Dispute Resolved',
        message: `Admin resolved your dispute (${decision}).`,
        link: '/dashboard/disputes',
      }),
      Notification.notify({
        userId: dispute.againstUser,
        type: 'dispute_update',
        title: 'Dispute Resolved',
        message: `Admin resolved the dispute (${decision}).`,
        link: '/dashboard/disputes',
      }),
    ]);

    res.json({ success: true, dispute });
  } catch (err) {
    next(err);
  }
};
