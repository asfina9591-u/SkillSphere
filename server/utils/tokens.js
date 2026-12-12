const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const speakeasy = require('speakeasy');
const QRCode = require('qrcode');

const getJwtSecret = () => {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET environment variable is not set');
  }
  return process.env.JWT_SECRET;
};

const signToken = (userId, role) =>
  jwt.sign({ id: userId, role }, getJwtSecret(), {
    expiresIn: process.env.JWT_EXPIRE || '7d',
  });

const signTemp2FAToken = (userId) =>
  jwt.sign({ id: userId, twoFactorPending: true }, getJwtSecret(), {
    expiresIn: '10m',
  });

const verifyToken = (token) => jwt.verify(token, getJwtSecret());

const generateRandomToken = () => {
  const raw = crypto.randomBytes(32).toString('hex');
  const hashed = crypto.createHash('sha256').update(raw).digest('hex');
  return { raw, hashed };
};

const hashToken = (raw) => crypto.createHash('sha256').update(raw).digest('hex');

const generate2FASecret = async (email) => {
  const secret = speakeasy.generateSecret({
    name: `SkillSphere (${email})`,
    issuer: 'SkillSphere',
    length: 20,
  });
  const qrCodeDataUrl = await QRCode.toDataURL(secret.otpauth_url);
  return {
    base32: secret.base32,
    otpauthUrl: secret.otpauth_url,
    qrCodeDataUrl,
  };
};

const verify2FAToken = (base32Secret, token) =>
  speakeasy.totp.verify({
    secret: base32Secret,
    encoding: 'base32',
    token: String(token || '').trim(),
    window: 1,
  });

module.exports = {
  signToken,
  signTemp2FAToken,
  verifyToken,
  generateRandomToken,
  hashToken,
  generate2FASecret,
  verify2FAToken,
};
