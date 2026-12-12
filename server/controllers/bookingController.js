const Booking = require('../models/Booking');
const Freelancer = require('../models/Freelancer');
const Notification = require('../models/Notification');

const generateHourlySlotsForDay = (startTime = '09:00', endTime = '17:00') => {
  const startHour = Number(startTime.split(':')[0]);
  const endHour = Number(endTime.split(':')[0]);
  const slots = [];
  for (let h = startHour; h < endHour; h += 1) {
    slots.push({
      startTime: `${String(h).padStart(2, '0')}:00`,
      endTime: `${String(h + 1).padStart(2, '0')}:00`,
    });
  }
  return slots;
};

const computeFreeSlotsForDate = async (freelancerProfile, dateStr) => {
  if ((freelancerProfile.availability?.blockedDates || []).includes(dateStr)) {
    return [];
  }
  const dayOfWeek = new Date(`${dateStr}T00:00:00Z`).getUTCDay();
  const dayConfig = (freelancerProfile.availability?.weeklySlots || []).find(
    (s) => s.dayOfWeek === dayOfWeek
  );
  if (!dayConfig) return [];

  const candidateSlots = generateHourlySlotsForDay(dayConfig.startTime, dayConfig.endTime);
  const existingBookings = await Booking.find({
    freelancer: freelancerProfile.user._id || freelancerProfile.user,
    date: dateStr,
    status: { $in: ['pending', 'confirmed'] },
  });

  const bookedStarts = new Set(existingBookings.map((b) => b.startTime));
  return candidateSlots.filter((slot) => !bookedStarts.has(slot.startTime));
};

exports.getAvailableSlots = async (req, res, next) => {
  try {
    const { freelancerId } = req.params;
    const dateStr = req.query.date || new Date(Date.now() + 86400000).toISOString().slice(0, 10);

    const freelancer = await Freelancer.findOne({ user: freelancerId });
    if (!freelancer) {
      return res.status(404).json({ success: false, message: 'Freelancer not found' });
    }

    const slots = await computeFreeSlotsForDate(freelancer, dateStr);
    res.json({
      success: true,
      date: dateStr,
      timezone: freelancer.availability?.timezone || 'Asia/Kolkata',
      slots,
    });
  } catch (err) {
    next(err);
  }
};

exports.createBooking = async (req, res, next) => {
  try {
    const { freelancerId, gigId, date, startTime, endTime, topic, notes } = req.body;
    if (!freelancerId || !date || !startTime || !topic) {
      return res.status(400).json({
        success: false,
        message: 'freelancerId, date, startTime, and topic are required',
      });
    }

    const conflict = await Booking.findOne({
      freelancer: freelancerId,
      date,
      startTime,
      status: { $in: ['pending', 'confirmed'] },
    });
    if (conflict) {
      return res.status(409).json({
        success: false,
        message: 'Selected time slot is already booked',
      });
    }

    const end =
      endTime || `${String(Number(startTime.split(':')[0]) + 1).padStart(2, '0')}:00`;

    const booking = await Booking.create({
      freelancer: freelancerId,
      client: req.user._id,
      gig: gigId || null,
      date,
      startTime,
      endTime: end,
      topic,
      notes: notes || '',
      meetingLink: `https://meet.jit.si/SkillSphere-${Date.now()}`,
      status: 'pending',
    });

    await Notification.notify({
      userId: freelancerId,
      type: 'booking_update',
      title: 'New Consultation Booking',
      message: `${req.user.name} booked a session on ${date} at ${startTime} for "${topic}".`,
      link: '/dashboard/bookings',
    });

    res.status(201).json({ success: true, booking });
  } catch (err) {
    next(err);
  }
};

exports.autoScheduleBooking = async (req, res, next) => {
  try {
    const { freelancerId, gigId, topic, notes, startFromDate } = req.body;
    if (!freelancerId || !topic) {
      return res.status(400).json({ success: false, message: 'freelancerId and topic are required' });
    }

    const freelancer = await Freelancer.findOne({ user: freelancerId });
    if (!freelancer) {
      return res.status(404).json({ success: false, message: 'Freelancer not found' });
    }

    const baseDate = startFromDate
      ? new Date(`${startFromDate}T00:00:00Z`)
      : new Date(Date.now() + 86400000);

    let chosenDate = null;
    let chosenSlot = null;

    for (let i = 0; i < 14; i += 1) {
      const d = new Date(baseDate.getTime() + i * 86400000);
      const dateStr = d.toISOString().slice(0, 10);
      const freeSlots = await computeFreeSlotsForDate(freelancer, dateStr);
      if (freeSlots.length > 0) {
        chosenDate = dateStr;
        chosenSlot = freeSlots[0];
        break;
      }
    }

    if (!chosenSlot) {
      return res.status(404).json({
        success: false,
        message: 'No available slots found in the next 14 days',
      });
    }

    const booking = await Booking.create({
      freelancer: freelancerId,
      client: req.user._id,
      gig: gigId || null,
      date: chosenDate,
      startTime: chosenSlot.startTime,
      endTime: chosenSlot.endTime,
      timezone: freelancer.availability?.timezone || 'Asia/Kolkata',
      topic,
      notes: notes || '',
      meetingLink: `https://meet.jit.si/SkillSphere-${Date.now()}`,
      isAutoScheduled: true,
      status: 'confirmed',
    });

    await Notification.notify({
      userId: freelancerId,
      type: 'booking_update',
      title: 'Auto-Scheduled Session Confirmed',
      message: `${req.user.name} auto-scheduled "${topic}" on ${chosenDate} at ${chosenSlot.startTime}.`,
      link: '/dashboard/bookings',
    });

    res.status(201).json({ success: true, booking });
  } catch (err) {
    next(err);
  }
};

exports.getMyBookings = async (req, res, next) => {
  try {
    const bookings = await Booking.find({
      $or: [{ client: req.user._id }, { freelancer: req.user._id }],
    })
      .populate('freelancer', 'name email avatar')
      .populate('client', 'name email avatar')
      .populate('gig', 'title')
      .sort({ date: 1, startTime: 1 });

    res.json({ success: true, bookings });
  } catch (err) {
    next(err);
  }
};

exports.updateBookingStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!['confirmed', 'cancelled', 'completed'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid booking status' });
    }

    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' });

    const isFreelancer = String(booking.freelancer) === String(req.user._id);
    const isClient = String(booking.client) === String(req.user._id);
    if (!isFreelancer && !isClient) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    if (['confirmed', 'completed'].includes(status) && !isFreelancer) {
      return res.status(403).json({
        success: false,
        message: 'Only the freelancer can confirm or complete a booking',
      });
    }

    booking.status = status;
    await booking.save();

    const notifyTarget = isFreelancer ? booking.client : booking.freelancer;
    await Notification.notify({
      userId: notifyTarget,
      type: 'booking_update',
      title: `Booking ${status}`,
      message: `Session "${booking.topic}" on ${booking.date} is now ${status}.`,
      link: '/dashboard/bookings',
    });

    res.json({ success: true, booking });
  } catch (err) {
    next(err);
  }
};
