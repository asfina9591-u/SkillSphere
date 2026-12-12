const { OAuth2Client } = require('google-auth-library');
const User = require('../models/User');
const Freelancer = require('../models/Freelancer');
const Client = require('../models/Client');
const { sendEmail } = require('../config/mailer');
const { uploadFileToCloud } = require('../middleware/uploadMiddleware');
const {
  signToken,
  signTemp2FAToken,
  verifyToken,
  generateRandomToken,
  hashToken,
  generate2FASecret,
  verify2FAToken,
} = require('../utils/tokens');

const ensureRoleProfile = async (user, extra = {}) => {
  if (user.role === 'freelancer') {
    const existing = await Freelancer.findOne({ user: user._id });
    if (!existing) {
      await Freelancer.create({
        user: user._id,
        title: extra.title || 'Hyperlocal Freelancer',
        location: extra.location || { city: extra.city || 'Bengaluru', country: 'India' },
      });
    }
  } else if (user.role === 'client') {
    const existing = await Client.findOne({ user: user._id });
    if (!existing) {
      await Client.create({
        user: user._id,
        companyName: extra.companyName || '',
        location: extra.location || { city: extra.city || 'Bengaluru', country: 'India' },
      });
    }
  }
};

const sanitizeUser = (user) => ({
  _id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  avatar: user.avatar,
  isEmailVerified: user.isEmailVerified,
  twoFactorEnabled: user.twoFactorEnabled,
  isSuspended: user.isSuspended,
  lastLogin: user.lastLogin,
  createdAt: user.createdAt,
});

exports.register = async (req, res, next) => {
  try {
    const { name, email, password, role = 'freelancer', city, title, companyName } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Name, email, and password are required' });
    }
    if (!['client', 'freelancer'].includes(role)) {
      return res.status(400).json({ success: false, message: 'Role must be client or freelancer' });
    }

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(409).json({ success: false, message: 'Email is already registered' });
    }

    const { raw: verifyTokenRaw, hashed: verifyTokenHashed } = generateRandomToken();

    const user = await User.create({
      name,
      email: email.toLowerCase(),
      password,
      role,
      emailVerificationToken: verifyTokenHashed,
      emailVerificationExpires: new Date(Date.now() + 24 * 60 * 60 * 1000),
    });

    await ensureRoleProfile(user, { city, title, companyName });

    const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
    const verifyUrl = `${clientUrl}/verify-email/${verifyTokenRaw}`;

    await sendEmail({
      to: user.email,
      subject: 'Verify your SkillSphere account',
      html: `<h2>Welcome to SkillSphere, ${user.name}!</h2>
             <p>Please verify your email address by clicking the link below:</p>
             <p><a href="${verifyUrl}">${verifyUrl}</a></p>
             <p>This link expires in 24 hours.</p>`,
      text: `Welcome to SkillSphere! Verify your email here: ${verifyUrl}`,
    });

    const token = signToken(user._id, user.role);

    res.status(201).json({
      success: true,
      message: 'Registration successful. Please check your email to verify your account.',
      token,
      user: sanitizeUser(user),
      ...(process.env.NODE_ENV !== 'production' && { verificationToken: verifyTokenRaw }),
    });
  } catch (err) {
    next(err);
  }
};

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required' });
    }

    const user = await User.findOne({ email: email.toLowerCase() }).select('+password +twoFactorSecret');
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }

    if (user.isSuspended) {
      return res.status(403).json({
        success: false,
        message: `Account suspended: ${user.suspensionReason || 'Contact administrator'}`,
      });
    }

    if (user.twoFactorEnabled) {
      const tempToken = signTemp2FAToken(user._id);
      return res.status(200).json({
        success: true,
        requires2FA: true,
        tempToken,
        message: 'Enter your 6-digit 2FA authenticator code to complete login.',
      });
    }

    user.lastLogin = new Date();
    await user.save({ validateBeforeSave: false });

    const token = signToken(user._id, user.role);
    res.json({
      success: true,
      token,
      user: sanitizeUser(user),
    });
  } catch (err) {
    next(err);
  }
};

exports.googleLogin = async (req, res, next) => {
  try {
    const { idToken, role = 'freelancer' } = req.body;
    if (!idToken) {
      return res.status(400).json({ success: false, message: 'Google idToken is required' });
    }
    if (!process.env.GOOGLE_CLIENT_ID) {
      return res.status(503).json({
        success: false,
        message: 'Google OAuth is not configured. Set GOOGLE_CLIENT_ID in server/.env',
      });
    }

    const oauthClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
    const ticket = await oauthClient.verifyIdToken({
      idToken,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    if (!payload || !payload.email) {
      return res.status(401).json({ success: false, message: 'Invalid Google token payload' });
    }

    let user = await User.findOne({ email: payload.email.toLowerCase() });
    if (!user) {
      const assignedRole = ['client', 'freelancer'].includes(role) ? role : 'freelancer';
      user = await User.create({
        name: payload.name || payload.email.split('@')[0],
        email: payload.email.toLowerCase(),
        googleId: payload.sub,
        avatar: payload.picture || '',
        role: assignedRole,
        isEmailVerified: Boolean(payload.email_verified),
      });
      await ensureRoleProfile(user);
    } else {
      if (!user.googleId) user.googleId = payload.sub;
      if (!user.avatar && payload.picture) user.avatar = payload.picture;
      if (!user.isEmailVerified && payload.email_verified) user.isEmailVerified = true;
    }

    if (user.isSuspended) {
      return res.status(403).json({
        success: false,
        message: `Account suspended: ${user.suspensionReason || 'Contact administrator'}`,
      });
    }

    if (user.twoFactorEnabled) {
      const tempToken = signTemp2FAToken(user._id);
      return res.json({
        success: true,
        requires2FA: true,
        tempToken,
        message: 'Two-factor authentication code required.',
      });
    }

    user.lastLogin = new Date();
    await user.save({ validateBeforeSave: false });

    const token = signToken(user._id, user.role);
    res.json({ success: true, token, user: sanitizeUser(user) });
  } catch (err) {
    next(err);
  }
};

exports.verifyEmail = async (req, res, next) => {
  try {
    const hashed = hashToken(req.params.token);
    const user = await User.findOne({
      emailVerificationToken: hashed,
      emailVerificationExpires: { $gt: new Date() },
    });

    if (!user) {
      return res.status(400).json({ success: false, message: 'Verification link is invalid or expired' });
    }

    user.isEmailVerified = true;
    user.emailVerificationToken = undefined;
    user.emailVerificationExpires = undefined;
    await user.save({ validateBeforeSave: false });

    res.json({ success: true, message: 'Email verified successfully' });
  } catch (err) {
    next(err);
  }
};

exports.resendVerification = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (user.isEmailVerified) {
      return res.json({ success: true, message: 'Email is already verified' });
    }

    const { raw, hashed } = generateRandomToken();
    user.emailVerificationToken = hashed;
    user.emailVerificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await user.save({ validateBeforeSave: false });

    const verifyUrl = `${process.env.CLIENT_URL || 'http://localhost:5173'}/verify-email/${raw}`;
    await sendEmail({
      to: user.email,
      subject: 'SkillSphere Email Verification',
      html: `<p>Click to verify your email: <a href="${verifyUrl}">${verifyUrl}</a></p>`,
      text: `Verify your SkillSphere email: ${verifyUrl}`,
    });

    res.json({
      success: true,
      message: 'Verification email sent',
      ...(process.env.NODE_ENV !== 'production' && { verificationToken: raw }),
    });
  } catch (err) {
    next(err);
  }
};

exports.forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ success: false, message: 'Email is required' });
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.json({
        success: true,
        message: 'If an account with that email exists, a password reset link has been sent.',
      });
    }

    const { raw, hashed } = generateRandomToken();
    user.resetPasswordToken = hashed;
    user.resetPasswordExpires = new Date(Date.now() + 60 * 60 * 1000);
    await user.save({ validateBeforeSave: false });

    const resetUrl = `${process.env.CLIENT_URL || 'http://localhost:5173'}/reset-password/${raw}`;
    await sendEmail({
      to: user.email,
      subject: 'SkillSphere Password Reset Request',
      html: `<p>You requested a password reset. Click below within 1 hour:</p>
             <p><a href="${resetUrl}">${resetUrl}</a></p>`,
      text: `Reset your SkillSphere password: ${resetUrl}`,
    });

    res.json({
      success: true,
      message: 'If an account with that email exists, a password reset link has been sent.',
      ...(process.env.NODE_ENV !== 'production' && { resetToken: raw }),
    });
  } catch (err) {
    next(err);
  }
};

exports.resetPassword = async (req, res, next) => {
  try {
    const { password } = req.body;
    if (!password || password.length < 6) {
      return res.status(400).json({ success: false, message: 'Password must be at least 6 characters' });
    }

    const hashed = hashToken(req.params.token);
    const user = await User.findOne({
      resetPasswordToken: hashed,
      resetPasswordExpires: { $gt: new Date() },
    }).select('+password');

    if (!user) {
      return res.status(400).json({ success: false, message: 'Reset token is invalid or expired' });
    }

    user.password = password;
    user.resetPasswordToken = undefined;
    user.resetPasswordExpires = undefined;
    await user.save();

    res.json({ success: true, message: 'Password reset successful. You can now log in.' });
  } catch (err) {
    next(err);
  }
};

exports.setup2FA = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('+twoFactorSecret');
    const secretData = await generate2FASecret(user.email);

    user.twoFactorSecret = secretData.base32;
    await user.save({ validateBeforeSave: false });

    res.json({
      success: true,
      secret: secretData.base32,
      qrCodeDataUrl: secretData.qrCodeDataUrl,
      otpauthUrl: secretData.otpauthUrl,
    });
  } catch (err) {
    next(err);
  }
};

exports.enable2FA = async (req, res, next) => {
  try {
    const { code } = req.body;
    const user = await User.findById(req.user._id).select('+twoFactorSecret');
    if (!user.twoFactorSecret) {
      return res.status(400).json({ success: false, message: 'Run 2FA setup first' });
    }

    const isValid = verify2FAToken(user.twoFactorSecret, code);
    if (!isValid) {
      return res.status(400).json({ success: false, message: 'Invalid authenticator code' });
    }

    user.twoFactorEnabled = true;
    await user.save({ validateBeforeSave: false });

    res.json({ success: true, message: 'Two-factor authentication enabled', twoFactorEnabled: true });
  } catch (err) {
    next(err);
  }
};

exports.verify2FALogin = async (req, res, next) => {
  try {
    const { tempToken, code } = req.body;
    if (!tempToken || !code) {
      return res.status(400).json({ success: false, message: 'tempToken and 2FA code are required' });
    }

    const decoded = verifyToken(tempToken);
    if (!decoded.twoFactorPending) {
      return res.status(400).json({ success: false, message: 'Invalid 2FA session token' });
    }

    const user = await User.findById(decoded.id).select('+twoFactorSecret');
    if (!user || !user.twoFactorEnabled || !user.twoFactorSecret) {
      return res.status(400).json({ success: false, message: '2FA is not enabled for this account' });
    }

    const isValid = verify2FAToken(user.twoFactorSecret, code);
    if (!isValid) {
      return res.status(401).json({ success: false, message: 'Invalid 2FA code' });
    }

    user.lastLogin = new Date();
    await user.save({ validateBeforeSave: false });

    const token = signToken(user._id, user.role);
    res.json({ success: true, token, user: sanitizeUser(user) });
  } catch (err) {
    next(err);
  }
};

exports.disable2FA = async (req, res, next) => {
  try {
    const { code } = req.body;
    const user = await User.findById(req.user._id).select('+twoFactorSecret');
    if (!user.twoFactorEnabled) {
      return res.status(400).json({ success: false, message: '2FA is not currently enabled' });
    }

    if (!verify2FAToken(user.twoFactorSecret, code)) {
      return res.status(401).json({ success: false, message: 'Invalid 2FA code' });
    }

    user.twoFactorEnabled = false;
    user.twoFactorSecret = undefined;
    await user.save({ validateBeforeSave: false });

    res.json({ success: true, message: 'Two-factor authentication disabled', twoFactorEnabled: false });
  } catch (err) {
    next(err);
  }
};

exports.getMe = async (req, res, next) => {
  try {
    let profile = null;
    if (req.user.role === 'freelancer') {
      profile = await Freelancer.findOne({ user: req.user._id });
    } else if (req.user.role === 'client') {
      profile = await Client.findOne({ user: req.user._id });
    }

    res.json({
      success: true,
      user: sanitizeUser(req.user),
      profile,
    });
  } catch (err) {
    next(err);
  }
};

exports.updateAvatar = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Image file is required' });
    }
    const uploaded = await uploadFileToCloud(req.file, 'skillsphere/avatars');
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { avatar: uploaded.url },
      { new: true }
    ).select('-password');

    res.json({ success: true, user: sanitizeUser(user), avatar: uploaded.url });
  } catch (err) {
    next(err);
  }
};
