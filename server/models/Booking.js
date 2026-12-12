const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema(
  {
    freelancer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    client: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    gig: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Gig',
      default: null,
    },
    date: { type: String, required: true }, // YYYY-MM-DD
    startTime: { type: String, required: true }, // HH:mm
    endTime: { type: String, required: true }, // HH:mm
    timezone: { type: String, default: 'Asia/Kolkata' },
    topic: { type: String, required: true, trim: true },
    notes: { type: String, default: '' },
    meetingLink: { type: String, default: '' },
    isAutoScheduled: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'cancelled', 'completed'],
      default: 'pending',
    },
  },
  { timestamps: true }
);

bookingSchema.index({ freelancer: 1, date: 1, startTime: 1 });
bookingSchema.index({ client: 1, date: 1 });

module.exports = mongoose.model('Booking', bookingSchema);
