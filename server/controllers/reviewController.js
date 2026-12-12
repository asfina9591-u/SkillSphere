const Review = require('../models/Review');
const Gig = require('../models/Gig');
const Freelancer = require('../models/Freelancer');
const User = require('../models/User');
const Notification = require('../models/Notification');

const computeFraudAnalysis = async ({ reviewerId, rating, subRatings, comment, gig }) => {
  let fraudScore = 0;
  const fraudFlags = [];

  // 1. Velocity check: multiple reviews by same user in last 1 hour
  const recentCount = await Review.countDocuments({
    reviewer: reviewerId,
    createdAt: { $gte: new Date(Date.now() - 60 * 60 * 1000) },
  });
  if (recentCount >= 3) {
    fraudScore += 35;
    fraudFlags.push('High review submission velocity');
  }

  // 2. Generic / repetitive / URL spam check
  const trimmed = (comment || '').trim();
  if (trimmed.length < 12) {
    fraudScore += 25;
    fraudFlags.push('Suspiciously short review text');
  }
  if (/https?:\/\/|www\./i.test(trimmed)) {
    fraudScore += 30;
    fraudFlags.push('Contains external promotional links');
  }

  // 3. Rating vs Sub-Rating consistency check
  if (subRatings) {
    const subs = [
      subRatings.quality,
      subRatings.communication,
      subRatings.timeliness,
      subRatings.professionalism,
    ].filter((v) => typeof v === 'number');
    if (subs.length > 0) {
      const subAvg = subs.reduce((a, b) => a + b, 0) / subs.length;
      if (Math.abs(subAvg - rating) >= 2.2) {
        fraudScore += 30;
        fraudFlags.push('Large discrepancy between overall rating and sub-ratings');
      }
    }
  }

  // 4. Uncompleted gig check
  if (gig && gig.status !== 'completed') {
    fraudScore += 25;
    fraudFlags.push('Review submitted on non-active/uncompleted gig');
  }

  return {
    fraudScore: Math.min(100, fraudScore),
    fraudFlags,
    isFlagged: fraudScore >= 50,
  };
};

const recalculateFreelancerReputation = async (userId) => {
  const freelancer = await Freelancer.findOne({ user: userId });
  if (!freelancer) return;

  const reviews = await Review.find({
    reviewee: userId,
    adminModerationStatus: { $ne: 'removed' },
  });

  if (reviews.length === 0) {
    freelancer.averageRating = 0;
    freelancer.totalReviews = 0;
    freelancer.reputationScore = freelancer.verificationBadge ? 25 : 10;
    await freelancer.save();
    return;
  }

  const breakdown = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let weightedSum = 0;
  let totalWeight = 0;

  for (const r of reviews) {
    const rounded = Math.min(5, Math.max(1, Math.round(r.rating)));
    breakdown[rounded] = (breakdown[rounded] || 0) + 1;
    const w = r.isFlagged ? r.weight * 0.25 : r.weight;
    weightedSum += r.rating * w;
    totalWeight += w;
  }

  const weightedAvg = totalWeight > 0 ? weightedSum / totalWeight : 0;
  const ratingPoints = (weightedAvg / 5) * 70; // up to 70 pts
  const volumePoints = Math.min(20, reviews.filter((r) => r.isVerifiedWork).length * 4); // up to 20 pts
  const badgePoints = freelancer.verificationBadge ? 10 : 0;

  freelancer.averageRating = Math.round(weightedAvg * 100) / 100;
  freelancer.totalReviews = reviews.length;
  freelancer.ratingBreakdown = breakdown;
  freelancer.reputationScore = Math.min(100, Math.round(ratingPoints + volumePoints + badgePoints));
  await freelancer.save();
};

exports.submitReview = async (req, res, next) => {
  try {
    const { gigId, rating, subRatings, comment } = req.body;
    if (!gigId || !rating || !comment) {
      return res.status(400).json({
        success: false,
        message: 'gigId, rating, and comment are required',
      });
    }

    const gig = await Gig.findById(gigId);
    if (!gig) return res.status(404).json({ success: false, message: 'Gig not found' });

    if (gig.status !== 'completed') {
      return res.status(400).json({
        success: false,
        message: 'Reviews are allowed only after the client approves project completion',
      });
    }

    const reviewerId = req.user._id.toString();
    const clientId = gig.client.toString();
    const freelancerId = gig.assignedFreelancer?.toString();

    if (
      reviewerId !== clientId &&
      reviewerId !== freelancerId
    ) {
      return res.status(403).json({
        success: false,
        message: 'You are not a participant in this gig',
      });
    }

    if (!freelancerId) {
      return res.status(400).json({
        success: false,
        message: 'This gig has no assigned freelancer',
      });
    }

    const expectedRevieweeId =
      reviewerId === clientId ? freelancerId : clientId;

    if (
      req.body.revieweeId &&
      req.body.revieweeId.toString() !== expectedRevieweeId
    ) {
      return res.status(400).json({
        success: false,
        message: 'You can only review the other project participant',
      });
    }

    const revieweeId = expectedRevieweeId;
    const existingReview = await Review.findOne({
      gig: gigId,
      reviewer: reviewerId,
    });

    if (existingReview) {
      return res.status(400).json({
        success: false,
        message: 'You have already submitted a review for this gig',
      });
    }

    const contractAmount = gig.budget?.max || 5000;
    const valueFactor = Math.min(2.0, 1 + Math.max(0, Math.log10(Math.max(1000, contractAmount)) - 3) * 0.4);
    const weight = Math.round(valueFactor * 100) / 100;

    const fraud = await computeFraudAnalysis({
      reviewerId: req.user._id,
      rating: Number(rating),
      subRatings,
      comment,
      gig,
    });

    const review = await Review.create({
      gig: gigId,
      reviewer: req.user._id,
      reviewee: revieweeId,
      rating: Number(rating),
      subRatings: subRatings || undefined,
      comment,
      weight,
      isVerifiedWork: true,
      fraudScore: fraud.fraudScore,
      fraudFlags: fraud.fraudFlags,
      isFlagged: fraud.isFlagged,
      adminModerationStatus: fraud.isFlagged ? 'flagged' : 'approved',
    });

    await recalculateFreelancerReputation(revieweeId);

    const revieweeUser = await User.findById(revieweeId).select('email name');
    await Notification.notify({
      userId: revieweeId,
      email: revieweeUser?.email,
      type: 'review_added',
      title: 'New Verified Review Received',
      message: `${req.user.name} left you a ${rating}★ review on "${gig.title}".`,
      link: `/freelancers/${revieweeId}`,
      sendMail: true,
    });

    res.status(201).json({ success: true, review });
  } catch (err) {
    next(err);
  }
};

exports.getUserReviews = async (req, res, next) => {
  try {
    const reviews = await Review.find({
      reviewee: req.params.userId,
      adminModerationStatus: { $ne: 'removed' },
    })
      .populate('reviewer', 'name avatar role')
      .populate('gig', 'title category')
      .sort({ createdAt: -1 });

    res.json({ success: true, reviews });
  } catch (err) {
    next(err);
  }
};

exports.getReviewAnalytics = async (req, res, next) => {
  try {
    const reviews = await Review.find({
      reviewee: req.params.userId,
      adminModerationStatus: { $ne: 'removed' },
    });

    const freelancer = await Freelancer.findOne({ user: req.params.userId }).select(
      'reputationScore averageRating totalReviews ratingBreakdown'
    );

    const totals = { quality: 0, communication: 0, timeliness: 0, professionalism: 0 };
    for (const r of reviews) {
      totals.quality += r.subRatings?.quality || r.rating;
      totals.communication += r.subRatings?.communication || r.rating;
      totals.timeliness += r.subRatings?.timeliness || r.rating;
      totals.professionalism += r.subRatings?.professionalism || r.rating;
    }

    const n = reviews.length || 1;
    res.json({
      success: true,
      analytics: {
        reputationScore: freelancer?.reputationScore || 0,
        averageRating: freelancer?.averageRating || 0,
        totalReviews: reviews.length,
        verifiedReviewsCount: reviews.filter((r) => r.isVerifiedWork).length,
        flaggedCount: reviews.filter((r) => r.isFlagged).length,
        ratingBreakdown: freelancer?.ratingBreakdown || { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
        subRatingAverages: {
          quality: Math.round((totals.quality / n) * 10) / 10,
          communication: Math.round((totals.communication / n) * 10) / 10,
          timeliness: Math.round((totals.timeliness / n) * 10) / 10,
          professionalism: Math.round((totals.professionalism / n) * 10) / 10,
        },
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.recalculateFreelancerReputation = recalculateFreelancerReputation;