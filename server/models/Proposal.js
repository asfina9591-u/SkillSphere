const mongoose = require('mongoose');

const negotiationEntrySchema = new mongoose.Schema(
  {
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: ['client', 'freelancer'], required: true },
    amount: { type: Number, required: true, min: 0 },
    message: { type: String, default: '' },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const proposalSchema = new mongoose.Schema(
  {
    gig: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Gig',
      required: true,
    },
    freelancer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    coverLetter: {
      type: String,
      required: [true, 'Proposal description is required'],
      maxlength: 3000,
    },
    bidAmount: {
      type: Number,
      required: [true, 'Bid amount is required'],
      min: 1,
    },
    estimatedDays: {
      type: Number,
      required: [true, 'Estimated completion days is required'],
      min: 1,
    },
    proposedMilestones: [
      {
        title: { type: String, required: true },
        description: { type: String, default: '' },
        amount: { type: Number, required: true, min: 0 },
      },
    ],
    status: {
      type: String,
      enum: ['pending', 'negotiating', 'accepted', 'rejected', 'withdrawn'],
      default: 'pending',
    },
    negotiationHistory: [negotiationEntrySchema],
  },
  { timestamps: true }
);

proposalSchema.index({ gig: 1, freelancer: 1 }, { unique: true });
proposalSchema.index({ freelancer: 1, createdAt: -1 });

module.exports = mongoose.model('Proposal', proposalSchema);
