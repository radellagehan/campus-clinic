
const jwt = require('jsonwebtoken');
const pool = require('../config/db');

const JWT_SECRET =
  process.env.JWT_SECRET || 'campus-clinic-super-secret-key-change-in-production';

/**
 * Removes password_hash before attaching user data to req.user.
 */
function sanitizeUser(user) {
  const {
    password_hash,
    ...safeUser
  } = user;

  return safeUser;
}

/**
 * Verifies the Bearer JWT token and retrieves the user from PostgreSQL.
 */
async function authenticate(req, res, next) {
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

  let decoded;

  try {
    decoded = jwt.verify(token, JWT_SECRET);
  } catch (error) {
    const isExpired = error.name === 'TokenExpiredError';

    return res.status(401).json({
      success: false,
      message: isExpired
        ? 'Authentication token has expired. Please log in again.'
        : 'Invalid authentication token.',
    });
  }

  try {
    const result = await pool.query(
      `SELECT id, name, email, role, student_id, phone, created_at
       FROM public.users
       WHERE id = $1
       LIMIT 1`,
      [decoded.id]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: 'Invalid token: user account no longer exists.',
      });
    }

    req.user = sanitizeUser(result.rows[0]);

    return next();
  } catch (error) {
    return next(error);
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
