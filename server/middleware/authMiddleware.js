const User = require('../models/User');
const { verifyToken } = require('../utils/tokens');

const extractBearerToken = (req) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.split(' ')[1];
  }
  return null;
};

const protect = async (req, res, next) => {
  try {
    const token = extractBearerToken(req);
    console.log('PAYMENT AUTH TOKEN PRESENT:', !!token);
    if (!token) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }

    const decoded = verifyToken(token);
    console.log('PAYMENT TOKEN VERIFIED');
    console.log('Decoded JWT:', decoded);
    if (decoded.twoFactorPending) {
      return res.status(401).json({
        success: false,
        message: 'Two-factor authentication verification required',
      });
    }

    const user = await User.findById(decoded.id).select('-password');
    if (!user) {
      return res.status(401).json({ success: false, message: 'User account not found' });
    }

    if (user.isSuspended) {
      return res.status(403).json({
        success: false,
        message: `Account suspended: ${user.suspensionReason || 'Contact administrator'}`,
      });
    }
    console.log('Authenticated user:', user.email, user.role);
    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Invalid or expired token' });
  }
};

const optionalAuth = async (req, res, next) => {
  try {
    const token = extractBearerToken(req);
    if (!token) return next();
    const decoded = verifyToken(token);
    if (!decoded.twoFactorPending) {
      const user = await User.findById(decoded.id).select('-password');
      if (user && !user.isSuspended) {
        req.user = user;
      }
    }
  } catch {
    // Ignore invalid optional token
  }
  next();
};

const authorize = (...roles) => (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Authentication required' });
  }
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({
      success: false,
      message: `Access denied for role '${req.user.role}'. Required: ${roles.join(', ')}`,
    });
  }
  next();
};

module.exports = { protect, optionalAuth, authorize };
