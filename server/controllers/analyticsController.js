const Freelancer = require('../models/Freelancer');
const Proposal = require('../models/Proposal');
const Payment = require('../models/Payment');
const Review = require('../models/Review');

exports.getFreelancerAnalytics = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const freelancer = await Freelancer.findOne({ user: userId });
    if (!freelancer) {
      return res.status(404).json({ success: false, message: 'Freelancer profile not found' });
    }

    const [proposals, payments, reviews] = await Promise.all([
      Proposal.find({ freelancer: userId }),
      Payment.find({ freelancer: userId }),
      Review.find({ reviewee: userId, adminModerationStatus: { $ne: 'removed' } }),
    ]);

    const acceptedProposals = proposals.filter((p) => p.status === 'accepted').length;
    const conversionRate =
      proposals.length > 0 ? Math.round((acceptedProposals / proposals.length) * 100) : 0;

    const escrowHeld = payments
      .filter((p) => p.status === 'escrow_held')
      .reduce((sum, p) => sum + p.netAmount, 0);
    const paidOut = payments
      .filter((p) => ['paid_out', 'released'].includes(p.status))
      .reduce((sum, p) => sum + p.netAmount, 0);

    // Last 6 months revenue aggregation
    const monthlyMap = new Map();
    const now = new Date();
    for (let i = 5; i >= 0; i -= 1) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const label = d.toLocaleString('en-US', { month: 'short', year: '2-digit' });
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      monthlyMap.set(key, { month: label, revenue: 0, count: 0 });
    }

    for (const p of payments) {
      if (!['paid_out', 'released'].includes(p.status)) continue;
      const d = new Date(p.releasedAt || p.updatedAt);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (monthlyMap.has(key)) {
        const entry = monthlyMap.get(key);
        entry.revenue += p.netAmount;
        entry.count += 1;
      }
    }

    const feedbackTotals = { quality: 0, communication: 0, timeliness: 0, professionalism: 0 };
    for (const r of reviews) {
      feedbackTotals.quality += r.subRatings?.quality || r.rating;
      feedbackTotals.communication += r.subRatings?.communication || r.rating;
      feedbackTotals.timeliness += r.subRatings?.timeliness || r.rating;
      feedbackTotals.professionalism += r.subRatings?.professionalism || r.rating;
    }
    const rLen = reviews.length || 1;

    res.json({
      success: true,
      analytics: {
        profileViews: freelancer.profileViews,
        viewHistory: freelancer.viewHistory.slice(-14),
        applications: {
          total: proposals.length,
          accepted: acceptedProposals,
          pending: proposals.filter((p) => p.status === 'pending').length,
          negotiating: proposals.filter((p) => p.status === 'negotiating').length,
          rejected: proposals.filter((p) => p.status === 'rejected').length,
          conversionRate,
        },
        earnings: {
          totalEarnings: Math.max(freelancer.totalEarnings, paidOut),
          escrowHeld,
          completedJobs: freelancer.completedJobs,
        },
        monthlyRevenue: Array.from(monthlyMap.values()),
        clientFeedback: {
          reputationScore: freelancer.reputationScore,
          averageRating: freelancer.averageRating,
          totalReviews: reviews.length,
          ratingBreakdown: freelancer.ratingBreakdown,
          subRatingAverages: {
            quality: Math.round((feedbackTotals.quality / rLen) * 10) / 10,
            communication: Math.round((feedbackTotals.communication / rLen) * 10) / 10,
            timeliness: Math.round((feedbackTotals.timeliness / rLen) * 10) / 10,
            professionalism: Math.round((feedbackTotals.professionalism / rLen) * 10) / 10,
          },
        },
      },
    });
  } catch (err) {
    next(err);
  }
};
