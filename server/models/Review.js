const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema(
  {
    gig: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Gig',
      required: true,
    },
    reviewer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    reviewee: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
    },
    subRatings: {
      quality: { type: Number, min: 1, max: 5, default: 5 },
      communication: { type: Number, min: 1, max: 5, default: 5 },
      timeliness: { type: Number, min: 1, max: 5, default: 5 },
      professionalism: { type: Number, min: 1, max: 5, default: 5 },
    },
    comment: {
      type: String,
      required: [true, 'Review comment is required'],
      maxlength: 2000,
    },
    weight: { type: Number, default: 1.0 },
    isVerifiedWork: { type: Boolean, default: false },
    fraudScore: { type: Number, default: 0, min: 0, max: 100 },
    fraudFlags: [{ type: String }],
    isFlagged: { type: Boolean, default: false },
    adminModerationStatus: {
      type: String,
      enum: ['approved', 'flagged', 'removed'],
      default: 'approved',
    },
  },
  { timestamps: true }
);

reviewSchema.index(
  { gig: 1, reviewer: 1 },
  {
    unique: true,
    partialFilterExpression: {
      gig: { $type: 'objectId' },
    },
    name: 'gig_1_reviewer_1',
  }
);
reviewSchema.index({ reviewee: 1, adminModerationStatus: 1, createdAt: -1 });

module.exports = mongoose.model('Review', reviewSchema);
