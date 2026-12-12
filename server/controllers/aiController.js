const Gig = require('../models/Gig');
const Freelancer = require('../models/Freelancer');
const User = require('../models/User');
const {
  getEmbedding,
  cosineSimilarity,
  haversineKm,
  skillOverlapRatio,
} = require('../utils/huggingface');

const computeProximityScore = (coordsA, coordsB, cityA, cityB, remoteAllowed) => {
  const distKm = haversineKm(coordsA, coordsB);
  if (cityA && cityB && cityA.toLowerCase().trim() === cityB.toLowerCase().trim()) {
    return { score: 1, distanceKm: distKm !== null ? Math.round(distKm) : 0 };
  }
  if (distKm !== null) {
    // 0 km => 1.0, 50 km => 0.75, 200+ km => 0.3 if remote else 0.1
    const raw = Math.max(0.1, 1 - distKm / 250);
    return {
      score: remoteAllowed ? Math.max(0.45, raw) : raw,
      distanceKm: Math.round(distKm),
    };
  }
  return { score: remoteAllowed ? 0.5 : 0.25, distanceKm: null };
};

exports.matchFreelancersForGig = async (req, res, next) => {
  try {
    const gig = await Gig.findById(req.params.gigId).select('+embedding');
    if (!gig) return res.status(404).json({ success: false, message: 'Gig not found' });

    const gigText = `${gig.title}. ${gig.category}. Required skills: ${gig.requiredSkills.join(', ')}. ${gig.description}`;
    const gigEmb =
      gig.embedding && gig.embedding.length > 0
        ? { vector: gig.embedding, engine: 'cached' }
        : await getEmbedding(gigText);

    if ((!gig.embedding || gig.embedding.length === 0) && gigEmb.vector.length > 0) {
      gig.embedding = gigEmb.vector;
      await gig.save();
    }

    const activeUsers = await User.find({ role: 'freelancer', isSuspended: false }).select('_id');
    const activeIds = activeUsers.map((u) => u._id);

    const freelancers = await Freelancer.find({ user: { $in: activeIds } })
      .select('+skillEmbedding')
      .populate('user', 'name email avatar isEmailVerified');

    let engineUsed = gigEmb.engine;
    const matches = [];

    for (const f of freelancers) {
      const fSkillsText = f.skills.map((s) => `${s.name} (${s.level})`).join(', ');
      const fText = `${f.title}. Skills: ${fSkillsText}. ${f.bio}`;

      let fVec = f.skillEmbedding;
      if (!fVec || fVec.length === 0 || fVec.length !== gigEmb.vector.length) {
        const resEmb = await getEmbedding(fText);
        fVec = resEmb.vector;
        if (resEmb.engine === 'huggingface') engineUsed = 'huggingface';
        f.skillEmbedding = fVec;
        await f.save();
      }

      const semanticSim = cosineSimilarity(gigEmb.vector, fVec);
      const overlap = skillOverlapRatio(gig.requiredSkills, f.skills);
      const skillSimilarity = 0.55 * semanticSim + 0.45 * overlap;

      const ratingScore =
        f.averageRating > 0
          ? 0.7 * (f.averageRating / 5) + 0.3 * ((f.reputationScore || 50) / 100)
          : 0.5;

      const { score: proximityScore, distanceKm } = computeProximityScore(
        gig.location?.geo?.coordinates,
        f.location?.geo?.coordinates,
        gig.location?.city,
        f.location?.city,
        gig.location?.remoteAllowed
      );

      const verificationBonus = f.verificationBadge ? 0.05 : 0;
      const totalScore = Math.min(
        100,
        Math.round((0.55 * skillSimilarity + 0.25 * ratingScore + 0.2 * proximityScore + verificationBonus) * 100)
      );

      matches.push({
        freelancer: f,
        matchScore: totalScore,
        breakdown: {
          skillSimilarity: Math.round(skillSimilarity * 100),
          ratingScore: Math.round(ratingScore * 100),
          proximityScore: Math.round(proximityScore * 100),
          distanceKm,
        },
      });
    }

    matches.sort((a, b) => b.matchScore - a.matchScore);

    res.json({
      success: true,
      aiEngine: engineUsed,
      gigId: gig._id,
      matches: matches.slice(0, 10),
    });
  } catch (err) {
    next(err);
  }
};

exports.recommendGigsForFreelancer = async (req, res, next) => {
  try {
    const freelancer = await Freelancer.findOne({ user: req.user._id }).select('+skillEmbedding');
    if (!freelancer) {
      return res.status(404).json({ success: false, message: 'Freelancer profile not found' });
    }

    const fSkillsText = freelancer.skills.map((s) => `${s.name} (${s.level})`).join(', ');
    const fText = `${freelancer.title}. Skills: ${fSkillsText}. ${freelancer.bio}`;

    let fVec = freelancer.skillEmbedding;
    let engineUsed = 'cached';
    if (!fVec || fVec.length === 0) {
      const emb = await getEmbedding(fText);
      fVec = emb.vector;
      engineUsed = emb.engine;
      freelancer.skillEmbedding = fVec;
      await freelancer.save();
    }

    const openGigs = await Gig.find({ status: 'open', approvalStatus: 'approved' })
      .select('+embedding')
      .populate('client', 'name avatar');

    const recommendations = [];
    for (const gig of openGigs) {
      let gVec = gig.embedding;
      if (!gVec || gVec.length === 0 || gVec.length !== fVec.length) {
        const gText = `${gig.title}. ${gig.category}. Skills: ${gig.requiredSkills.join(', ')}. ${gig.description}`;
        const emb = await getEmbedding(gText);
        gVec = emb.vector;
        if (emb.engine === 'huggingface') engineUsed = 'huggingface';
        gig.embedding = gVec;
        await gig.save();
      }

      const semanticSim = cosineSimilarity(fVec, gVec);
      const overlap = skillOverlapRatio(gig.requiredSkills, freelancer.skills);
      const skillSimilarity = 0.55 * semanticSim + 0.45 * overlap;

      const { score: proximityScore, distanceKm } = computeProximityScore(
        gig.location?.geo?.coordinates,
        freelancer.location?.geo?.coordinates,
        gig.location?.city,
        freelancer.location?.city,
        gig.location?.remoteAllowed
      );

      const matchScore = Math.min(
        100,
        Math.round((0.75 * skillSimilarity + 0.25 * proximityScore) * 100)
      );

      recommendations.push({
        gig,
        matchScore,
        distanceKm,
        skillSimilarity: Math.round(skillSimilarity * 100),
      });
    }

    recommendations.sort((a, b) => b.matchScore - a.matchScore);

    res.json({
      success: true,
      aiEngine: engineUsed,
      recommendations: recommendations.slice(0, 10),
    });
  } catch (err) {
    next(err);
  }
};

exports.getTrendingSkills = async (req, res, next) => {
  try {
    const recentGigs = await Gig.find({
      approvalStatus: 'approved',
      status: { $in: ['open', 'in_progress', 'completed'] },
    })
      .select('requiredSkills budget createdAt')
      .sort({ createdAt: -1 })
      .limit(200);

    const skillStats = new Map();
    const now = Date.now();

    for (const gig of recentGigs) {
      const ageDays = Math.max(1, (now - new Date(gig.createdAt).getTime()) / (1000 * 60 * 60 * 24));
      const recencyWeight = 1 / Math.sqrt(ageDays);
      const avgBudget = ((gig.budget?.min || 0) + (gig.budget?.max || 0)) / 2;

      for (const rawSkill of gig.requiredSkills || []) {
        const key = rawSkill.trim().toLowerCase();
        if (!key) continue;
        const entry = skillStats.get(key) || {
          skill: rawSkill.trim(),
          demandCount: 0,
          trendScore: 0,
          totalBudget: 0,
        };
        entry.demandCount += 1;
        entry.trendScore += recencyWeight * 10;
        entry.totalBudget += avgBudget;
        skillStats.set(key, entry);
      }
    }

    const trending = Array.from(skillStats.values())
      .map((item) => ({
        skill: item.skill,
        demandCount: item.demandCount,
        trendScore: Math.round(item.trendScore * 10) / 10,
        avgBudget: Math.round(item.totalBudget / item.demandCount),
      }))
      .sort((a, b) => b.trendScore - a.trendScore)
      .slice(0, 12);

    res.json({ success: true, trendingSkills: trending });
  } catch (err) {
    next(err);
  }
};
