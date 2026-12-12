const mongoose = require('mongoose');

const skillSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    level: {
      type: String,
      enum: ['beginner', 'intermediate', 'expert'],
      default: 'intermediate',
    },
    years: { type: Number, default: 1, min: 0, max: 50 },
  },
  { _id: true }
);

const portfolioItemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    imageUrl: { type: String, default: '' },
    projectUrl: { type: String, default: '' },
    tags: [{ type: String, trim: true }],
  },
  { _id: true, timestamps: true }
);

const certificationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    issuer: { type: String, required: true, trim: true },
    year: { type: Number },
    credentialUrl: { type: String, default: '' },
  },
  { _id: true }
);

const experienceSchema = new mongoose.Schema(
  {
    role: { type: String, required: true, trim: true },
    company: { type: String, required: true, trim: true },
    startDate: { type: String, required: true },
    endDate: { type: String, default: 'Present' },
    current: { type: Boolean, default: false },
    description: { type: String, default: '' },
  },
  { _id: true }
);

const weeklySlotSchema = new mongoose.Schema(
  {
    dayOfWeek: { type: Number, min: 0, max: 6, required: true },
    startTime: { type: String, required: true }, // "09:00"
    endTime: { type: String, required: true }, // "17:00"
  },
  { _id: false }
);

const freelancerSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    title: { type: String, default: 'Freelance Specialist', trim: true },
    bio: { type: String, default: '', maxlength: 2000 },
    yearsOfExperience: { type: Number, default: 0, min: 0 },
    location: {
      city: { type: String, default: '', trim: true },
      state: { type: String, default: '', trim: true },
      country: { type: String, default: 'India', trim: true },
      geo: {
        type: { type: String, enum: ['Point'], default: 'Point' },
        coordinates: { type: [Number], default: [77.5946, 12.9716] }, // [lng, lat]
      },
    },
    skills: [skillSchema],
    portfolio: [portfolioItemSchema],
    resume: {
      url: { type: String, default: '' },
      filename: { type: String, default: '' },
      publicId: { type: String, default: '' },
    },
    certifications: [certificationSchema],
    experience: [experienceSchema],
    availability: {
      isAvailable: { type: Boolean, default: true },
      timezone: { type: String, default: 'Asia/Kolkata' },
      weeklySlots: {
        type: [weeklySlotSchema],
        default: [
          { dayOfWeek: 1, startTime: '09:00', endTime: '17:00' },
          { dayOfWeek: 2, startTime: '09:00', endTime: '17:00' },
          { dayOfWeek: 3, startTime: '09:00', endTime: '17:00' },
          { dayOfWeek: 4, startTime: '09:00', endTime: '17:00' },
          { dayOfWeek: 5, startTime: '09:00', endTime: '17:00' },
        ],
      },
      blockedDates: [{ type: String }],
    },
    pricing: {
      hourlyRate: { type: Number, default: 500, min: 0 },
      milestoneMin: { type: Number, default: 2000, min: 0 },
      currency: { type: String, default: 'INR' },
    },
    verificationStatus: {
      type: String,
      enum: ['unverified', 'pending', 'verified', 'rejected'],
      default: 'unverified',
    },
    verificationBadge: { type: Boolean, default: false },
    verificationNotes: { type: String, default: '' },
    verificationDocs: [
      {
        name: String,
        url: String,
      },
    ],
    reputationScore: { type: Number, default: 0, min: 0, max: 100 },
    averageRating: { type: Number, default: 0, min: 0, max: 5 },
    totalReviews: { type: Number, default: 0 },
    ratingBreakdown: {
      1: { type: Number, default: 0 },
      2: { type: Number, default: 0 },
      3: { type: Number, default: 0 },
      4: { type: Number, default: 0 },
      5: { type: Number, default: 0 },
    },
    profileViews: { type: Number, default: 0 },
    viewHistory: [
      {
        date: { type: String }, // YYYY-MM-DD
        count: { type: Number, default: 0 },
      },
    ],
    completedJobs: { type: Number, default: 0 },
    totalEarnings: { type: Number, default: 0 },
    skillEmbedding: {
      type: [Number],
      default: [],
      select: false,
    },
  },
  { timestamps: true }
);

freelancerSchema.index({ 'location.geo': '2dsphere' });
freelancerSchema.index({ 'skills.name': 1, averageRating: -1 });
freelancerSchema.index({ title: 'text', bio: 'text', 'skills.name': 'text', 'location.city': 'text' });

module.exports = mongoose.model('Freelancer', freelancerSchema);
