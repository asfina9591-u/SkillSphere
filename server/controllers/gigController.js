const Gig = require('../models/Gig');
const Client = require('../models/Client');
const Freelancer = require('../models/Freelancer');
const Notification = require('../models/Notification');
const { uploadFileToCloud } = require('../middleware/uploadMiddleware');
const { getEmbedding } = require('../utils/huggingface');

exports.listOpenGigs = async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 12));
    const skip = (page - 1) * limit;

    const filter = { status: 'open', approvalStatus: 'approved' };

    const [gigs, total] = await Promise.all([
      Gig.find(filter)
        .populate('client', 'name avatar email')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Gig.countDocuments(filter),
    ]);

    res.json({
      success: true,
      gigs,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    next(err);
  }
};

exports.getMyGigs = async (req, res, next) => {
  try {
    const query =
      req.user.role === 'client'
        ? { client: req.user._id }
        : {
            $or: [
              { assignedFreelancer: req.user._id },
              { invitedFreelancers: req.user._id },
            ],
          };

    const gigs = await Gig.find(query)
      .populate('client', 'name avatar email')
      .populate('assignedFreelancer', 'name avatar email')
      .sort({ createdAt: -1 });

    res.json({ success: true, gigs });
  } catch (err) {
    next(err);
  }
};

exports.getGigById = async (req, res, next) => {
  try {
    const gig = await Gig.findById(req.params.id)
      .populate('client', 'name avatar email')
      .populate('assignedFreelancer', 'name avatar email')
      .populate('invitedFreelancers', 'name avatar email');

    if (!gig) {
      return res.status(404).json({ success: false, message: 'Gig not found' });
    }

    res.json({ success: true, gig });
  } catch (err) {
    next(err);
  }
};

exports.createGig = async (req, res, next) => {
  try {
    const {
      title,
      description,
      category,
      requiredSkills,
      experienceLevel,
      budget,
      milestones,
      location,
      deadline,
    } = req.body;

    if (!title || !description || !budget?.min || !budget?.max) {
      return res.status(400).json({
        success: false,
        message: 'Title, description, and budget min/max are required',
      });
    }

    const skillsArr = Array.isArray(requiredSkills)
      ? requiredSkills
      : typeof requiredSkills === 'string'
        ? requiredSkills.split(',').map((s) => s.trim()).filter(Boolean)
        : [];

    const textForEmbedding = `${title}. ${category || ''}. Skills: ${skillsArr.join(', ')}. ${description}`;
    const { vector } = await getEmbedding(textForEmbedding);

    const gig = await Gig.create({
      client: req.user._id,
      title,
      description,
      category: category || 'Web Development',
      requiredSkills: skillsArr,
      experienceLevel: experienceLevel || 'intermediate',
      budget: {
        min: Number(budget.min),
        max: Number(budget.max),
        type: budget.type || 'fixed',
        currency: budget.currency || 'INR',
      },
      milestones: Array.isArray(milestones) ? milestones : [],
      location: {
        city: location?.city || '',
        state: location?.state || '',
        country: location?.country || 'India',
        remoteAllowed: location?.remoteAllowed ?? true,
        geo: {
          type: 'Point',
          coordinates: location?.coordinates || [77.5946, 12.9716],
        },
      },
      deadline: deadline ? new Date(deadline) : undefined,
      status: 'pending_approval',
      approvalStatus: 'pending',
      embedding: vector,
    });

    await Client.findOneAndUpdate(
      { user: req.user._id },
      { $inc: { postedGigsCount: 1 } }
    );

    res.status(201).json({
      success: true,
      message: 'Gig created and submitted for admin approval',
      gig,
    });
  } catch (err) {
    next(err);
  }
};

exports.updateGig = async (req, res, next) => {
  try {
    const gig = await Gig.findById(req.params.id);
    if (!gig) return res.status(404).json({ success: false, message: 'Gig not found' });

    if (String(gig.client) !== String(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized to update this gig' });
    }

    const allowed = [
      'title',
      'description',
      'category',
      'requiredSkills',
      'experienceLevel',
      'budget',
      'milestones',
      'deadline',
    ];
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        gig[key] = req.body[key];
      }
    }
    if (req.body.location) {
      gig.location = {
        ...gig.location.toObject(),
        ...req.body.location,
        geo: req.body.location.coordinates
          ? { type: 'Point', coordinates: req.body.location.coordinates }
          : gig.location.geo,
      };
    }

    await gig.save();
    res.json({ success: true, gig });
  } catch (err) {
    next(err);
  }
};

exports.deleteGig = async (req, res, next) => {
  try {
    const gig = await Gig.findById(req.params.id);
    if (!gig) return res.status(404).json({ success: false, message: 'Gig not found' });

    if (String(gig.client) !== String(req.user._id) && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized to delete this gig' });
    }

    if (gig.status === 'in_progress') {
      return res.status(400).json({
        success: false,
        message: 'Cannot delete an active in-progress gig. Cancel or open a dispute instead.',
      });
    }

    gig.status = 'cancelled';
    await gig.save();
    res.json({ success: true, message: 'Gig cancelled', gig });
  } catch (err) {
    next(err);
  }
};

exports.inviteFreelancer = async (req, res, next) => {
  try {
    const { freelancerId } = req.body;
    const gig = await Gig.findById(req.params.id);
    if (!gig) return res.status(404).json({ success: false, message: 'Gig not found' });
    if (String(gig.client) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only the gig owner can invite' });
    }

    const freelancerProfile = await Freelancer.findOne({ user: freelancerId }).populate(
      'user',
      'email name'
    );
    if (!freelancerProfile) {
      return res.status(404).json({ success: false, message: 'Freelancer not found' });
    }

    if (!gig.invitedFreelancers.some((id) => String(id) === String(freelancerId))) {
      gig.invitedFreelancers.push(freelancerId);
      await gig.save();

      await Notification.notify({
        userId: freelancerId,
        email: freelancerProfile.user?.email,
        type: 'gig_invited',
        title: 'You were invited to a gig!',
        message: `${req.user.name} invited you to apply for "${gig.title}".`,
        link: `/gigs/${gig._id}`,
        sendMail: true,
      });
    }

    res.json({ success: true, message: 'Freelancer invited', gig });
  } catch (err) {
    next(err);
  }
};

exports.uploadGigDocuments = async (req, res, next) => {
  try {
    const gig = await Gig.findById(req.params.id);
    if (!gig) return res.status(404).json({ success: false, message: 'Gig not found' });
    if (String(gig.client) !== String(req.user._id)) {
      return res.status(403).json({ success: false, message: 'Only the gig owner can upload docs' });
    }
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ success: false, message: 'No files provided' });
    }

    for (const file of req.files) {
      const uploaded = await uploadFileToCloud(file, 'skillsphere/gigs');
      gig.documents.push({ name: uploaded.name, url: uploaded.url, publicId: uploaded.publicId });
    }

    await gig.save();
    res.json({ success: true, documents: gig.documents });
  } catch (err) {
    next(err);
  }
};
