const Gig = require('../models/Gig');
const Freelancer = require('../models/Freelancer');
const User = require('../models/User');

exports.searchGigs = async (req, res, next) => {
  try {
    const {
      q,
      city,
      lng,
      lat,
      radiusKm = 50,
      skills,
      category,
      minBudget,
      maxBudget,
      experienceLevel,
      remoteAllowed,
      sort = 'newest',
      page = 1,
      limit = 12,
    } = req.query;

    const filter = { status: 'open', approvalStatus: 'approved' };

    if (q) {
      const regex = new RegExp(q.trim(), 'i');
      filter.$or = [{ title: regex }, { description: regex }, { requiredSkills: regex }];
    }
    if (city) {
      filter['location.city'] = new RegExp(city.trim(), 'i');
    }
    if (lng && lat) {
      filter['location.geo'] = {
        $near: {
          $geometry: { type: 'Point', coordinates: [Number(lng), Number(lat)] },
          $maxDistance: Number(radiusKm) * 1000,
        },
      };
    }
    if (skills) {
      const list = skills
        .split(',')
        .map((s) => new RegExp(`^${s.trim()}$`, 'i'))
        .filter(Boolean);
      if (list.length) filter.requiredSkills = { $in: list };
    }
    if (category) {
      filter.category = new RegExp(category.trim(), 'i');
    }
    if (experienceLevel) {
      filter.experienceLevel = experienceLevel;
    }
    if (remoteAllowed === 'true') {
      filter['location.remoteAllowed'] = true;
    }
    if (minBudget) {
      filter['budget.max'] = { $gte: Number(minBudget) };
    }
    if (maxBudget) {
      filter['budget.min'] = { $lte: Number(maxBudget) };
    }

    const sortMap = {
      newest: { createdAt: -1 },
      budget_high: { 'budget.max': -1 },
      budget_low: { 'budget.min': 1 },
    };

    const pageNum = Math.max(1, Number(page));
    const limitNum = Math.min(50, Math.max(1, Number(limit)));
    const skip = (pageNum - 1) * limitNum;

    const queryBuilder = Gig.find(filter)
      .populate('client', 'name avatar email')
      .skip(skip)
      .limit(limitNum);

    if (!lng || !lat) {
      queryBuilder.sort(sortMap[sort] || sortMap.newest);
    }

    const [gigs, total] = await Promise.all([queryBuilder, Gig.countDocuments(filter)]);

    res.json({
      success: true,
      gigs,
      pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
    });
  } catch (err) {
    next(err);
  }
};

exports.searchFreelancers = async (req, res, next) => {
  try {
    const {
      q,
      city,
      lng,
      lat,
      radiusKm = 50,
      skill,
      minRate,
      maxRate,
      minRating,
      minExperience,
      verifiedOnly,
      sort = 'reputation',
      page = 1,
      limit = 12,
    } = req.query;

    const activeUsers = await User.find({ role: 'freelancer', isSuspended: false }).select('_id');
    const activeIds = activeUsers.map((u) => u._id);

    const filter = { user: { $in: activeIds } };

    if (q) {
      const regex = new RegExp(q.trim(), 'i');
      filter.$or = [{ title: regex }, { bio: regex }, { 'skills.name': regex }];
    }
    if (city) {
      filter['location.city'] = new RegExp(city.trim(), 'i');
    }
    if (lng && lat) {
      filter['location.geo'] = {
        $near: {
          $geometry: { type: 'Point', coordinates: [Number(lng), Number(lat)] },
          $maxDistance: Number(radiusKm) * 1000,
        },
      };
    }
    if (skill) {
      filter['skills.name'] = new RegExp(skill.trim(), 'i');
    }
    if (minRate || maxRate) {
      filter['pricing.hourlyRate'] = {};
      if (minRate) filter['pricing.hourlyRate'].$gte = Number(minRate);
      if (maxRate) filter['pricing.hourlyRate'].$lte = Number(maxRate);
    }
    if (minRating) {
      filter.averageRating = { $gte: Number(minRating) };
    }
    if (minExperience) {
      filter.yearsOfExperience = { $gte: Number(minExperience) };
    }
    if (verifiedOnly === 'true') {
      filter.verificationBadge = true;
    }

    const sortMap = {
      reputation: { reputationScore: -1, averageRating: -1 },
      rating: { averageRating: -1, totalReviews: -1 },
      rate_low: { 'pricing.hourlyRate': 1 },
      rate_high: { 'pricing.hourlyRate': -1 },
    };

    const pageNum = Math.max(1, Number(page));
    const limitNum = Math.min(50, Math.max(1, Number(limit)));
    const skip = (pageNum - 1) * limitNum;

    const queryBuilder = Freelancer.find(filter)
      .populate('user', 'name email avatar isEmailVerified')
      .skip(skip)
      .limit(limitNum);

    if (!lng || !lat) {
      queryBuilder.sort(sortMap[sort] || sortMap.reputation);
    }

    const [freelancers, total] = await Promise.all([
      queryBuilder,
      Freelancer.countDocuments(filter),
    ]);

    res.json({
      success: true,
      freelancers,
      pagination: { page: pageNum, limit: limitNum, total, pages: Math.ceil(total / limitNum) },
    });
  } catch (err) {
    next(err);
  }
};
