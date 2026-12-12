const mongoose = require('mongoose');
const { emitToUser } = require('../config/socket');
const { sendEmail } = require('../config/mailer');

const notificationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: [
        'new_gig',
        'gig_approved',
        'gig_invited',
        'proposal_received',
        'proposal_negotiating',
        'proposal_accepted',
        'proposal_rejected',
        'payment_escrow',
        'payment_received',
        'payment_refunded',
        'completion_requested',
        'completion_approved',
        'review_added',
        'new_message',
        'booking_update',
        'dispute_update',
        'deadline_reminder',
        'system',
      ],
      default: 'system',
    },
    title: { type: String, required: true },
    message: { type: String, required: true },
    link: { type: String, default: '/dashboard/notifications' },
    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    isRead: { type: Boolean, default: false },
    emailSent: { type: Boolean, default: false },
  },
  { timestamps: true }
);

notificationSchema.index({ user: 1, isRead: 1, createdAt: -1 });

notificationSchema.statics.notify = async function notify({
  userId,
  email,
  type = 'system',
  title,
  message,
  link = '/dashboard/notifications',
  metadata = {},
  sendMail = false,
}) {
  const doc = await this.create({
    user: userId,
    type,
    title,
    message,
    link,
    metadata,
  });

  emitToUser(userId, 'notification:new', doc);

  if (sendMail && email) {
    const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
    const mailRes = await sendEmail({
      to: email,
      subject: `SkillSphere: ${title}`,
      html: `<h3>${title}</h3><p>${message}</p><p><a href="${clientUrl}${link}">Open in SkillSphere</a></p>`,
      text: `${title}\n${message}\n${clientUrl}${link}`,
    });
    if (mailRes.sent) {
      doc.emailSent = true;
      await doc.save();
    }
  }

  return doc;
};

module.exports = mongoose.model('Notification', notificationSchema);