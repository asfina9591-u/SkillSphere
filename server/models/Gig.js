const mongoose = require('mongoose');

const milestoneSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    amount: { type: Number, required: true, min: 0 },
    dueDate: { type: Date },
    status: {
      type: String,
      enum: ['pending', 'escrow_held', 'in_progress', 'submitted', 'released', 'disputed'],
      default: 'pending',
    },
    deliverables: [
      {
        name: String,
        url: String,
        uploadedAt: { type: Date, default: Date.now },
      },
    ],
  },
  { _id: true }
);

const gigSchema = new mongoose.Schema(
  {
    client: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    title: {
      type: String,
      required: [true, 'Gig title is required'],
      trim: true,
      maxlength: 150,
    },
    description: {
      type: String,
      required: [true, 'Gig description is required'],
      maxlength: 5000,
    },
    category: {
      type: String,
      required: true,
      default: 'Web Development',
      trim: true,
    },
    requiredSkills: [{ type: String, trim: true }],
    experienceLevel: {
      type: String,
      enum: ['entry', 'intermediate', 'expert'],
      default: 'intermediate',
    },
    budget: {
      min: { type: Number, required: true, min: 0 },
      max: { type: Number, required: true, min: 0 },
      type: { type: String, enum: ['fixed', 'hourly'], default: 'fixed' },
      currency: { type: String, default: 'INR' },
    },
    milestones: [milestoneSchema],
    documents: [
      {
        name: String,
        url: String,
        publicId: String,
      },
    ],
    location: {
      city: { type: String, default: '', trim: true },
      state: { type: String, default: '', trim: true },
      country: { type: String, default: 'India', trim: true },
      remoteAllowed: { type: Boolean, default: true },
      geo: {
        type: { type: String, enum: ['Point'], default: 'Point' },
        coordinates: { type: [Number], default: [77.5946, 12.9716] },
      },
    },
    invitedFreelancers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    assignedFreelancer: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    acceptedProposal: { type: mongoose.Schema.Types.ObjectId, ref: 'Proposal' },
    status: {
      type: String,
      enum: ['pending_approval', 'open', 'in_progress', 'completed', 'cancelled', 'disputed'],
      default: 'pending_approval',
    },
    completionRequestedAt: { type: Date, default: null },
    completionRequestMessage: { type: String, default: '' },
    completedAt: { type: Date, default: null },
    completedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    approvalStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },
    approvalNotes: { type: String, default: '' },
    deadline: Date,
    applicantsCount: { type: Number, default: 0 },
    embedding: {
      type: [Number],
      default: [],
      select: false,
    },
  },
  { timestamps: true }
);

gigSchema.index({ 'location.geo': '2dsphere' });
gigSchema.index({ title: 'text', description: 'text', requiredSkills: 'text', 'location.city': 'text' });
gigSchema.index({ status: 1, approvalStatus: 1, createdAt: -1 });

module.exports = mongoose.model('Gig', gigSchema);