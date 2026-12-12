const mongoose = require('mongoose');

const paymentSchema = new mongoose.Schema(
  {
    gig: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Gig',
      required: true,
    },
    milestoneId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    client: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    freelancer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    amount: { type: Number, required: true, min: 1 },
    platformFee: { type: Number, default: 0 },
    netAmount: { type: Number, default: 0 },
    currency: { type: String, default: 'INR' },
    razorpayOrderId: { type: String, index: true },
    razorpayPaymentId: { type: String, index: true },
    razorpaySignature: { type: String },
    razorpayPayoutId: { type: String },
    razorpayRefundId: { type: String },
    type: {
      type: String,
      enum: ['escrow_deposit', 'milestone_release', 'payout', 'refund'],
      default: 'escrow_deposit',
    },
    status: {
      type: String,
      enum: ['created', 'escrow_held', 'released', 'paid_out', 'refunded', 'disputed', 'failed'],
      default: 'created',
    },
    refundReason: { type: String, default: '' },
    releasedAt: Date,
    refundedAt: Date,
  },
  { timestamps: true }
);

paymentSchema.index({ client: 1, createdAt: -1 });
paymentSchema.index({ freelancer: 1, createdAt: -1 });

module.exports = mongoose.model('Payment', paymentSchema);
