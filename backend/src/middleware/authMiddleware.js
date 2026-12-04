const jwt = require('jsonwebtoken');
const { db, sanitizeUser } = require('../config/database');

const JWT_SECRET = process.env.JWT_SECRET || 'campus-clinic-super-secret-key-change-in-production';

/**
 * Verifies the Bearer JWT token from the Authorization header
 * and attaches the authenticated user to req.user.
 */
function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      message: 'Authentication required. Provide a Bearer token in the Authorization header.',
    });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Authentication token is empty.',
    });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = db.users.find((u) => u.id === decoded.id);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid token: user account no longer exists.',
      });
    }

    req.user = sanitizeUser(user);
    return next();
  } catch (error) {
    const isExpired = error.name === 'TokenExpiredError';
    return res.status(401).json({
      success: false,
      message: isExpired
        ? 'Authentication token has expired. Please log in again.'
        : 'Invalid authentication token.',
    });
  }
}

/**
 * Restricts route access to users whose role is in allowedRoles.
 */
function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required.',
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Required role: ${allowedRoles.join(' or ')}.`,
      });
    }

    return next();
  };
}

module.exports = {
  JWT_SECRET,
  authenticate,
  authorize,
};
