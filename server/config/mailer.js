const nodemailer = require('nodemailer');

const isMailerConfigured = () =>
  Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

let transporter = null;

const getTransporter = () => {
  if (!isMailerConfigured()) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }
  return transporter;
};

const sendEmail = async ({ to, subject, html, text }) => {
  const client = getTransporter();
  if (!client) {
    console.warn(`[Mailer] SMTP not configured; skipped email "${subject}" to ${to}`);
    return { sent: false, reason: 'SMTP_NOT_CONFIGURED' };
  }

  try {
    const info = await client.sendMail({
      from: process.env.EMAIL_FROM || `SkillSphere <${process.env.SMTP_USER}>`,
      to,
      subject,
      html,
      text,
    });
    return { sent: true, messageId: info.messageId };
  } catch (err) {
    console.error('[Mailer] Failed to send email:', err.message);
    return { sent: false, error: err.message };
  }
};

module.exports = { sendEmail, isMailerConfigured };
