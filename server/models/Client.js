const mongoose = require('mongoose');

const clientSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    companyName: { type: String, default: '', trim: true },
    industry: { type: String, default: '', trim: true },
    bio: { type: String, default: '', maxlength: 1500 },
    website: { type: String, default: '', trim: true },
    location: {
      city: { type: String, default: '', trim: true },
      state: { type: String, default: '', trim: true },
      country: { type: String, default: 'India', trim: true },
      geo: {
        type: { type: String, enum: ['Point'], default: 'Point' },
        coordinates: { type: [Number], default: [77.5946, 12.9716] },
      },
    },
    totalSpent: { type: Number, default: 0 },
    postedGigsCount: { type: Number, default: 0 },
    verifiedPayment: { type: Boolean, default: false },
  },
  { timestamps: true }
);

clientSchema.index({ 'location.geo': '2dsphere' });

module.exports = mongoose.model('Client', clientSchema);
