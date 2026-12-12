const Progress = require('../models/Progress');
const Gig = require('../models/Gig');
const Notification = require('../models/Notification');
const { uploadFileToCloud } = require('../middleware/uploadMiddleware');

const recomputePercentage = (tasks = []) => {
  if (tasks.length === 0) return 0;
  const done = tasks.filter((t) => t.completed).length;
  return Math.round((done / tasks.length) * 100);
};

const getId = (ref) => String(ref?._id || ref || '');

const verifyParticipantOrAdmin = (gig, user) =>
  user.role === 'admin' ||
  getId(gig.client) === String(user._id) ||
  getId(gig.assignedFreelancer) === String(user._id);

exports.getGigProgress = async (req, res, next) => {
  try {
    const gig = await Gig.findById(req.params.gigId)
      .populate('client', 'name email')
      .populate('assignedFreelancer', 'name email');
    if (!gig) return res.status(404).json({ success: false, message: 'Gig not found' });

    if (!verifyParticipantOrAdmin(gig, req.user)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    let progress = await Progress.findOne({ gig: gig._id }).populate('logs.author', 'name role');
    if (!progress) {
      const initialTasks = (gig.milestones || []).map((m) => ({
        title: m.title,
        milestoneId: m._id,
        completed: m.status === 'released',
      }));
      progress = await Progress.create({
        gig: gig._id,
        freelancer: gig.assignedFreelancer?._id || gig.client._id,
        tasks: initialTasks,
        completionPercentage: recomputePercentage(initialTasks),
        nextDeadline: gig.deadline || new Date(Date.now() + 7 * 86400000),
      });
    }

    res.json({ success: true, progress, gig });
  } catch (err) {
    next(err);
  }
};

exports.addTask = async (req, res, next) => {
  try {
    const { title, milestoneId } = req.body;
    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: 'Task title is required' });
    }

    const gig = await Gig.findById(req.params.gigId);
    if (!gig) return res.status(404).json({ success: false, message: 'Gig not found' });
    if (!verifyParticipantOrAdmin(gig, req.user)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    let progress = await Progress.findOne({ gig: gig._id });
    if (!progress) {
      progress = await Progress.create({
        gig: gig._id,
        freelancer: gig.assignedFreelancer || gig.client,
        tasks: [],
      });
    }

    progress.tasks.push({ title: title.trim(), milestoneId: milestoneId || null });
    progress.completionPercentage = recomputePercentage(progress.tasks);
    await progress.save();

    res.status(201).json({ success: true, progress });
  } catch (err) {
    next(err);
  }
};

exports.toggleTask = async (req, res, next) => {
  try {
    const gig = await Gig.findById(req.params.gigId);
    if (!gig) return res.status(404).json({ success: false, message: 'Gig not found' });
    if (!verifyParticipantOrAdmin(gig, req.user)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const progress = await Progress.findOne({ gig: gig._id });
    if (!progress) return res.status(404).json({ success: false, message: 'Tracker not found' });

    const task = progress.tasks.id(req.params.taskId);
    if (!task) return res.status(404).json({ success: false, message: 'Task not found' });

    task.completed = !task.completed;
    task.completedAt = task.completed ? new Date() : undefined;
    progress.completionPercentage = recomputePercentage(progress.tasks);
    await progress.save();

    res.json({ success: true, progress });
  } catch (err) {
    next(err);
  }
};

exports.addProgressLog = async (req, res, next) => {
  try {
    const { summary, hoursSpent = 0 } = req.body;
    if (!summary || !summary.trim()) {
      return res.status(400).json({ success: false, message: 'Progress summary is required' });
    }

    const gig = await Gig.findById(req.params.gigId).populate('client', 'email');
    if (!gig) return res.status(404).json({ success: false, message: 'Gig not found' });
    if (!verifyParticipantOrAdmin(gig, req.user)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const attachments = [];
    if (req.files && req.files.length > 0) {
      for (const file of req.files) {
        const uploaded = await uploadFileToCloud(file, 'skillsphere/progress');
        attachments.push({ name: uploaded.name, url: uploaded.url });
      }
    }

    let progress = await Progress.findOne({ gig: gig._id });
    if (!progress) {
      progress = await Progress.create({
        gig: gig._id,
        freelancer: gig.assignedFreelancer || gig.client._id,
        tasks: [],
      });
    }

    progress.logs.unshift({
      author: req.user._id,
      summary: summary.trim(),
      hoursSpent: Number(hoursSpent),
      attachments,
    });
    await progress.save();

    const notifyTarget =
      String(req.user._id) === String(gig.client._id) ? gig.assignedFreelancer : gig.client._id;
    if (notifyTarget) {
      await Notification.notify({
        userId: notifyTarget,
        type: 'system',
        title: `Progress Update on "${gig.title}"`,
        message: `${req.user.name}: ${summary.trim().slice(0, 100)}`,
        link: `/dashboard/progress/${gig._id}`,
      });
    }

    const populated = await Progress.findById(progress._id).populate('logs.author', 'name role');
    res.status(201).json({ success: true, progress: populated });
  } catch (err) {
    next(err);
  }
};

exports.sendDeadlineReminder = async (req, res, next) => {
  try {
    const gig = await Gig.findById(req.params.gigId).populate('assignedFreelancer', 'email name');
    if (!gig) return res.status(404).json({ success: false, message: 'Gig not found' });
    if (!verifyParticipantOrAdmin(gig, req.user)) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const progress = await Progress.findOne({ gig: gig._id });
    const deadlineDate = progress?.nextDeadline || gig.deadline;

    if (gig.assignedFreelancer) {
      await Notification.notify({
        userId: gig.assignedFreelancer._id,
        email: gig.assignedFreelancer.email,
        type: 'deadline_reminder',
        title: `Deadline Reminder: ${gig.title}`,
        message: deadlineDate
          ? `Upcoming milestone deadline on ${new Date(deadlineDate).toDateString()}. Current progress: ${
              progress?.completionPercentage || 0
            }%.`
          : `Please update progress on "${gig.title}".`,
        link: `/dashboard/progress/${gig._id}`,
        sendMail: true,
      });
    }

    if (progress) {
      progress.reminderSent = true;
      await progress.save();
    }

    res.json({ success: true, message: 'Deadline reminder dispatched' });
  } catch (err) {
    next(err);
  }
};
