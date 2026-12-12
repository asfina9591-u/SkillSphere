const mongoose = require('mongoose');

const progressSchema = new mongoose.Schema(
  {
    gig: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Gig',
      required: true,
      unique: true,
    },
    freelancer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    tasks: [
      {
        title: { type: String, required: true, trim: true },
        milestoneId: { type: mongoose.Schema.Types.ObjectId, default: null },
        completed: { type: Boolean, default: false },
        completedAt: Date,
      },
    ],
    completionPercentage: { type: Number, default: 0, min: 0, max: 100 },
    logs: [
      {
        author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        summary: { type: String, required: true },
        hoursSpent: { type: Number, default: 0, min: 0 },
        attachments: [
          {
            name: String,
            url: String,
          },
        ],
        createdAt: { type: Date, default: Date.now },
      },
    ],
    nextDeadline: Date,
    reminderSent: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Progress', progressSchema);
