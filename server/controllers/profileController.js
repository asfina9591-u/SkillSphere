const Freelancer = require('../models/Freelancer');
const Client = require('../models/Client');
const User = require('../models/User');
const { uploadFileToCloud } = require('../middleware/uploadMiddleware');

exports.listFreelancers = async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 12));
    const skip = (page - 1) * limit;

    const activeUsers = await User.find({ role: 'freelancer', isSuspended: false }).select('_id');
    const activeIds = activeUsers.map((u) => u._id);

    const [freelancers, total] = await Promise.all([
      Freelancer.find({ user: { $in: activeIds } })
        .populate('user', 'name email avatar isEmailVerified')
        .sort({ verificationBadge: -1, reputationScore: -1, averageRating: -1 })
        .skip(skip)
        .limit(limit),
      Freelancer.countDocuments({ user: { $in: activeIds } }),
    ]);

    res.json({
      success: true,
      freelancers,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    next(err);
  }
};

exports.getFreelancerProfile = async (req, res, next) => {
  try {
    const { userId } = req.params;
    const freelancer = await Freelancer.findOne({ user: userId }).populate(
      'user',
      'name email avatar isEmailVerified createdAt'
    );

    if (!freelancer) {
      return res.status(404).json({ success: false, message: 'Freelancer profile not found' });
    }

    // Track profile views when viewed by someone else
    if (!req.user || String(req.user._id) !== String(userId)) {
      const today = new Date().toISOString().slice(0, 10);
      freelancer.profileViews += 1;
      const todayEntry = freelancer.viewHistory.find((v) => v.date === today);
      if (todayEntry) {
        todayEntry.count += 1;
      } else {
        freelancer.viewHistory.push({ date: today, count: 1 });
        if (freelancer.viewHistory.length > 90) {
          freelancer.viewHistory = freelancer.viewHistory.slice(-90);
        }
      }
      await freelancer.save();
    }

    res.json({ success: true, freelancer });
  } catch (err) {
    next(err);
  }
};

exports.updateMyFreelancerProfile = async (req, res, next) => {
  try {
    const {
      name,
      title,
      bio,
      yearsOfExperience,
      location,
      skills,
      certifications,
      experience,
      availability,
      pricing,
    } = req.body;

    if (name) {
      await User.findByIdAndUpdate(req.user._id, { name });
    }

    const freelancer = await Freelancer.findOne({ user: req.user._id });
    if (!freelancer) {
      return res.status(404).json({ success: false, message: 'Freelancer profile not found' });
    }

    if (title !== undefined) freelancer.title = title;
    if (bio !== undefined) freelancer.bio = bio;
    if (yearsOfExperience !== undefined) freelancer.yearsOfExperience = Number(yearsOfExperience);
    if (location) {
      freelancer.location = {
        ...freelancer.location.toObject(),
        ...location,
        geo: location.coordinates
          ? { type: 'Point', coordinates: location.coordinates }
          : freelancer.location.geo,
      };
    }
    if (Array.isArray(skills)) {
      freelancer.skills = skills;
      freelancer.skillEmbedding = []; // Invalidate cached embedding so AI recomputes
    }
    if (Array.isArray(certifications)) freelancer.certifications = certifications;
    if (Array.isArray(experience)) freelancer.experience = experience;
    if (availability) {
      freelancer.availability = {
        ...freelancer.availability.toObject(),
        ...availability,
      };
    }
    if (pricing) {
      freelancer.pricing = {
        ...freelancer.pricing.toObject(),
        ...pricing,
      };
    }

    await freelancer.save();
    const populated = await Freelancer.findById(freelancer._id).populate(
      'user',
      'name email avatar isEmailVerified'
    );

    res.json({ success: true, freelancer: populated });
  } catch (err) {
    next(err);
  }
};

exports.addPortfolioItem = async (req, res, next) => {
  try {
    const { title, description, projectUrl, tags, imageUrl } = req.body;
    if (!title) {
      return res.status(400).json({ success: false, message: 'Portfolio item title is required' });
    }

    let finalImageUrl = imageUrl || '';
    if (req.file) {
      const uploaded = await uploadFileToCloud(req.file, 'skillsphere/portfolio');
      finalImageUrl = uploaded.url;
    }

    const parsedTags = Array.isArray(tags)
      ? tags
      : typeof tags === 'string'
        ? tags.split(',').map((t) => t.trim()).filter(Boolean)
        : [];

    const freelancer = await Freelancer.findOneAndUpdate(
      { user: req.user._id },
      {
        $push: {
          portfolio: {
            title,
            description: description || '',
            projectUrl: projectUrl || '',
            imageUrl: finalImageUrl,
            tags: parsedTags,
          },
        },
      },
      { new: true }
    );

    res.status(201).json({ success: true, portfolio: freelancer.portfolio });
  } catch (err) {
    next(err);
  }
};

exports.deletePortfolioItem = async (req, res, next) => {
  try {
    const freelancer = await Freelancer.findOneAndUpdate(
      { user: req.user._id },
      { $pull: { portfolio: { _id: req.params.itemId } } },
      { new: true }
    );

    if (!freelancer) {
      return res.status(404).json({ success: false, message: 'Freelancer profile not found' });
    }

    res.json({ success: true, portfolio: freelancer.portfolio });
  } catch (err) {
    next(err);
  }
};

exports.uploadResume = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Resume file is required' });
    }

    const uploaded = await uploadFileToCloud(req.file, 'skillsphere/resumes');
    const freelancer = await Freelancer.findOneAndUpdate(
      { user: req.user._id },
      {
        resume: {
          url: uploaded.url,
          filename: uploaded.name,
          publicId: uploaded.publicId,
        },
      },
      { new: true }
    );

    res.json({ success: true, resume: freelancer.resume });
  } catch (err) {
    next(err);
  }
};

exports.requestVerification = async (req, res, next) => {
  try {
    const docs = [];
    if (req.files && req.files.length > 0) {
      for (const file of req.files) {
        const uploaded = await uploadFileToCloud(file, 'skillsphere/verification');
        docs.push({ name: uploaded.name, url: uploaded.url });
      }
    }

    const update = {
      verificationStatus: 'pending',
      verificationNotes: req.body.notes || 'Verification requested by freelancer',
    };
    if (docs.length > 0) {
      update.$push = { verificationDocs: { $each: docs } };
    }

    const freelancer = await Freelancer.findOneAndUpdate(
      { user: req.user._id },
      docs.length > 0
        ? {
            verificationStatus: 'pending',
            verificationNotes: update.verificationNotes,
            $push: { verificationDocs: { $each: docs } },
          }
        : {
            verificationStatus: 'pending',
            verificationNotes: update.verificationNotes,
          },
      { new: true }
    );

    res.json({
      success: true,
      message: 'Verification request submitted for admin review',
      verificationStatus: freelancer.verificationStatus,
      verificationDocs: freelancer.verificationDocs,
    });
  } catch (err) {
    next(err);
  }
};

exports.getMyClientProfile = async (req, res, next) => {
  try {
    const client = await Client.findOne({ user: req.user._id }).populate(
      'user',
      'name email avatar isEmailVerified'
    );
    if (!client) {
      return res.status(404).json({ success: false, message: 'Client profile not found' });
    }
    res.json({ success: true, client });
  } catch (err) {
    next(err);
  }
};

exports.updateMyClientProfile = async (req, res, next) => {
  try {
    const { name, companyName, industry, bio, website, location } = req.body;
    if (name) {
      await User.findByIdAndUpdate(req.user._id, { name });
    }

    const client = await Client.findOne({ user: req.user._id });
    if (!client) {
      return res.status(404).json({ success: false, message: 'Client profile not found' });
    }

    if (companyName !== undefined) client.companyName = companyName;
    if (industry !== undefined) client.industry = industry;
    if (bio !== undefined) client.bio = bio;
    if (website !== undefined) client.website = website;
    if (location) {
      client.location = {
        ...client.location.toObject(),
        ...location,
        geo: location.coordinates
          ? { type: 'Point', coordinates: location.coordinates }
          : client.location.geo,
      };
    }

    await client.save();
    const populated = await Client.findById(client._id).populate(
      'user',
      'name email avatar isEmailVerified'
    );

    res.json({ success: true, client: populated });
  } catch (err) {
    next(err);
  }
};
