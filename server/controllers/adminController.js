
const mongoose = require('mongoose');
const User = require('../models/User');
const Freelancer = require('../models/Freelancer');
const Gig = require('../models/Gig');
const Payment = require('../models/Payment');
const Review = require('../models/Review');
const AdminLog = require('../models/AdminLog');
const Notification = require('../models/Notification');
const { recalculateFreelancerReputation } = require('./reviewController');

const logAdminAction = async (req, action, targetType, targetId, details = {}) => {
  await AdminLog.create({
    admin: req.user._id,
    action,
    targetType,
    targetId,
    details,
    ipAddress: req.ip || '',
  });
};

exports.getPlatformAnalytics = async (req, res, next) => {
  try {
    const [
      totalUsers,
      activeFreelancers,
      totalClients,
      totalGigs,
      completedGigs,
      cancelledOrDisputedGigs,
      paymentAgg,
      topCategories,
    ] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ role: 'freelancer', isSuspended: false }),
      User.countDocuments({ role: 'client', isSuspended: false }),
      Gig.countDocuments(),
      Gig.countDocuments({ status: 'completed' }),
      Gig.countDocuments({ status: { $in: ['cancelled', 'disputed'] } }),
      Payment.aggregate([
        { $match: { status: { $in: ['escrow_held', 'released', 'paid_out'] } } },
        {
          $group: {
            _id: null,
            grossVolume: { $sum: '$amount' },
            platformRevenue: { $sum: '$platformFee' },
          },
        },
      ]),
      Gig.aggregate([
        { $group: { _id: '$category', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 6 },
      ]),
    ]);

    const resolvedTotal = completedGigs + cancelledOrDisputedGigs;
    const jobSuccessRate =
      resolvedTotal > 0 ? Math.round((completedGigs / resolvedTotal) * 100) : 100;

    res.json({
      success: true,
      analytics: {
        totalUsers,
        activeFreelancers,
        totalClients,
        totalGigs,
        completedGigs,
        jobSuccessRate,
        grossVolume: paymentAgg[0]?.grossVolume || 0,
        platformRevenue: paymentAgg[0]?.platformRevenue || 0,
        topCategories: topCategories.map((c) => ({
          category: c._id || 'Other',
          count: c.count,
        })),
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.getAllUsers = async (req, res, next) => {
  try {
    const { role, q } = req.query;
    const filter = {};

    if (role) filter.role = role;

    if (q) {
      const regex = new RegExp(q.trim(), 'i');
      filter.$or = [{ name: regex }, { email: regex }];
    }

    const users = await User.find(filter)
      .select('-password')
      .sort({ createdAt: -1 })
      .limit(100);

    const freelancers = await Freelancer.find({
      user: {
        $in: users.filter((u) => u.role === 'freelancer').map((u) => u._id),
      },
    }).select('user verificationStatus verificationBadge reputationScore');

    const fMap = new Map(freelancers.map((f) => [String(f.user), f]));

    const enriched = users.map((u) => ({
      ...u.toObject(),
      freelancerMeta: fMap.get(String(u._id)) || null,
    }));

    res.json({ success: true, users: enriched });
  } catch (err) {
    next(err);
  }
};

exports.toggleSuspendUser = async (req, res, next) => {
  try {
    const { suspend, reason } = req.body;

    const user = await User.findById(req.params.id).select('-password');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    if (user.role === 'admin') {
      return res.status(400).json({
        success: false,
        message: 'Cannot suspend an admin account',
      });
    }

    user.isSuspended = Boolean(suspend);
    user.suspensionReason = suspend ? reason || 'Policy violation' : '';

    await user.save({ validateBeforeSave: false });

    await logAdminAction(
      req,
      suspend ? 'SUSPEND_USER' : 'UNSUSPEND_USER',
      'User',
      user._id,
      { reason: user.suspensionReason }
    );

    res.json({ success: true, user });
  } catch (err) {
    next(err);
  }
};

exports.verifyFreelancer = async (req, res, next) => {
  try {
    const { status, notes } = req.body;

    if (!['verified', 'rejected'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be verified or rejected',
      });
    }

    const freelancer = await Freelancer.findOneAndUpdate(
      { user: req.params.userId },
      {
        verificationStatus: status,
        verificationBadge: status === 'verified',
        verificationNotes: notes || '',
      },
      { new: true }
    );

    if (!freelancer) {
      return res.status(404).json({
        success: false,
        message: 'Freelancer profile not found',
      });
    }

    await recalculateFreelancerReputation(req.params.userId);

    await logAdminAction(
      req,
      `FREELANCER_${status.toUpperCase()}`,
      'Freelancer',
      freelancer._id,
      { notes }
    );

    await Notification.notify({
      userId: req.params.userId,
      type: 'system',
      title: `Verification ${status === 'verified' ? 'Approved' : 'Rejected'}`,
      message:
        status === 'verified'
          ? 'Congratulations! Your Verified Pro badge is now live.'
          : `Verification was not approved: ${notes || 'Please update your profile docs.'}`,
      link: '/dashboard/profile',
    });

    res.json({ success: true, freelancer });
  } catch (err) {
    next(err);
  }
};

exports.getPendingGigs = async (req, res, next) => {
  try {
    const gigs = await Gig.find({ approvalStatus: 'pending' })
      .populate('client', 'name email')
      .sort({ createdAt: -1 });

    res.json({ success: true, gigs });
  } catch (err) {
    next(err);
  }
};

exports.approveGig = async (req, res, next) => {
  try {
    const { decision, notes } = req.body;

    if (!['approved', 'rejected'].includes(decision)) {
      return res.status(400).json({
        success: false,
        message: 'Decision must be approved or rejected',
      });
    }

    const gig = await Gig.findByIdAndUpdate(
      req.params.id,
      {
        approvalStatus: decision,
        status: decision === 'approved' ? 'open' : 'cancelled',
        approvalNotes: notes || '',
      },
      { new: true }
    ).populate('client', 'email name');

    if (!gig) {
      return res.status(404).json({
        success: false,
        message: 'Gig not found',
      });
    }

    await logAdminAction(
      req,
      `GIG_${decision.toUpperCase()}`,
      'Gig',
      gig._id,
      { notes }
    );

    await Notification.notify({
      userId: gig.client._id,
      email: gig.client.email,
      type: 'gig_approved',
      title: `Gig ${decision === 'approved' ? 'Approved & Live' : 'Rejected'}`,
      message: `Your gig "${gig.title}" has been ${decision} by an administrator.`,
      link: `/gigs/${gig._id}`,
      sendMail: true,
    });

    res.json({ success: true, gig });
  } catch (err) {
    next(err);
  }
};

// Supports both current and legacy payment document structures.
exports.getAllPayments = async (req, res, next) => {
  try {
    console.log('UPDATED GET ALL PAYMENTS FUNCTION HIT');

    const payments = await Payment.find()
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    const toObjectId = (value) => {
      if (!value) return null;

      if (value instanceof mongoose.Types.ObjectId) {
        return value;
      }

      if (!mongoose.Types.ObjectId.isValid(value)) {
        return null;
      }

      return new mongoose.Types.ObjectId(value);
    };

    // Collect legacy contract references.
    const contractIds = [
      ...new Map(
        payments
          .map((p) => toObjectId(p.contractId || p.contract))
          .filter(Boolean)
          .map((id) => [String(id), id])
      ).values(),
    ];

    // Read legacy contracts directly from MongoDB.
    const contracts = contractIds.length
      ? await mongoose.connection
        .collection('contracts')
        .find({ _id: { $in: contractIds } })
        .toArray()
      : [];

    const contractMap = new Map(
      contracts.map((c) => [String(c._id), c])
    );

    const gigIds = [];
    const userIds = [];

    // Collect IDs from current payment fields and legacy contracts.
    payments.forEach((p) => {
      const contractId = toObjectId(p.contractId || p.contract);
      const contract = contractId
        ? contractMap.get(String(contractId))
        : null;

      const gigId =
        toObjectId(p.gig) ||
        toObjectId(contract?.gigId);

      const clientId =
        toObjectId(p.client) ||
        toObjectId(p.clientId) ||
        toObjectId(p.paidBy) ||
        toObjectId(contract?.clientId);

      const freelancerId =
        toObjectId(p.freelancer) ||
        toObjectId(p.freelancerId) ||
        toObjectId(contract?.freelancerId);

      if (gigId) gigIds.push(gigId);
      if (clientId) userIds.push(clientId);
      if (freelancerId) userIds.push(freelancerId);
    });

    const [gigs, users] = await Promise.all([
      Gig.find({ _id: { $in: gigIds } })
        .select('title')
        .lean(),

      User.find({ _id: { $in: userIds } })
        .select('name email')
        .lean(),
    ]);

    const gigMap = new Map(
      gigs.map((gig) => [String(gig._id), gig])
    );

    const userMap = new Map(
      users.map((user) => [String(user._id), user])
    );

    // Return enriched records without writing to the database.
    const enrichedPayments = payments.map((p) => {
      const contractId = toObjectId(p.contractId || p.contract);
      const contract = contractId
        ? contractMap.get(String(contractId))
        : null;

      const gigId =
        toObjectId(p.gig) ||
        toObjectId(contract?.gigId);

      const clientId =
        toObjectId(p.client) ||
        toObjectId(p.clientId) ||
        toObjectId(p.paidBy) ||
        toObjectId(contract?.clientId);

      const freelancerId =
        toObjectId(p.freelancer) ||
        toObjectId(p.freelancerId) ||
        toObjectId(contract?.freelancerId);

      return {
        ...p,
        gig: gigId ? gigMap.get(String(gigId)) || null : null,
        client: clientId ? userMap.get(String(clientId)) || null : null,
        freelancer: freelancerId
          ? userMap.get(String(freelancerId)) || null
          : null,
      };
    });

    res.json({
      success: true,
      payments: enrichedPayments,
    });
  } catch (err) {
    next(err);
  }
};

exports.getFlaggedReviews = async (req, res, next) => {
  try {
    const reviews = await Review.find({
      $or: [
        { isFlagged: true },
        { adminModerationStatus: 'flagged' },
      ],
    })
      .populate('reviewer', 'name email')
      .populate('reviewee', 'name email')
      .populate('gig', 'title')
      .sort({ fraudScore: -1, createdAt: -1 });

    res.json({ success: true, reviews });
  } catch (err) {
    next(err);
  }
};

exports.moderateReview = async (req, res, next) => {
  try {
    const { status } = req.body;

    if (!['approved', 'removed'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be approved or removed',
      });
    }

    const review = await Review.findByIdAndUpdate(
      req.params.id,
      {
        adminModerationStatus: status,
        isFlagged: status === 'removed',
      },
      { new: true }
    );

    if (!review) {
      return res.status(404).json({
        success: false,
        message: 'Review not found',
      });
    }

    await recalculateFreelancerReputation(review.reviewee);

    await logAdminAction(
      req,
      `REVIEW_${status.toUpperCase()}`,
      'Review',
      review._id
    );

    res.json({ success: true, review });
  } catch (err) {
    next(err);
  }
};

exports.getAdminLogs = async (req, res, next) => {
  try {
    const logs = await AdminLog.find()
      .populate('admin', 'name email')
      .sort({ createdAt: -1 })
      .limit(100);

    res.json({ success: true, logs });
  } catch (err) {
    next(err);
  }
};
