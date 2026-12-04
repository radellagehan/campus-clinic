const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { db, getNextId, sanitizeUser } = require('../config/database');
const { JWT_SECRET } = require('../middleware/authMiddleware');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function signToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role },
    JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
  );
}

/**
 * POST /api/auth/register
 * Registers a new student account.
 */
function register(req, res) {
  const { name, email, password, student_id, phone } = req.body || {};

  if (!name || typeof name !== 'string' || name.trim().length < 2) {
    return res.status(400).json({
      success: false,
      message: 'Valid name (at least 2 characters) is required.',
    });
  }

  if (!email || typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
    return res.status(400).json({
      success: false,
      message: 'A valid email address is required.',
    });
  }

  if (!password || typeof password !== 'string' || password.length < 6) {
    return res.status(400).json({
      success: false,
      message: 'Password must be at least 6 characters long.',
    });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existingUser = db.users.find((u) => u.email.toLowerCase() === normalizedEmail);
  if (existingUser) {
    return res.status(409).json({
      success: false,
      message: 'An account with this email already exists.',
    });
  }

  if (student_id !== undefined && student_id !== null && String(student_id).trim() !== '') {
    const normalizedStudentId = String(student_id).trim();
    const duplicateStudentId = db.users.find((u) => u.student_id === normalizedStudentId);
    if (duplicateStudentId) {
      return res.status(409).json({
        success: false,
        message: 'This student_id is already registered.',
      });
    }
  }

  const newUser = {
    id: getNextId('users'),
    name: name.trim(),
    email: normalizedEmail,
    password_hash: bcrypt.hashSync(password, 8),
    role: 'student',
    student_id: student_id ? String(student_id).trim() : `2026${String(1000 + getNextId('users'))}`,
    phone: phone ? String(phone).trim() : null,
    created_at: new Date().toISOString(),
  };

  db.users.push(newUser);
  const token = signToken(newUser);

  return res.status(201).json({
    success: true,
    message: 'Student account registered successfully.',
    data: {
      token,
      user: sanitizeUser(newUser),
    },
  });
}

/**
 * POST /api/auth/login
 * Authenticates student, staff, or admin and returns a JWT token.
 */
function login(req, res) {
  const { email, password } = req.body || {};

  if (!email || typeof email !== 'string' || !password || typeof password !== 'string') {
    return res.status(400).json({
      success: false,
      message: 'Email and password are required.',
    });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const user = db.users.find((u) => u.email.toLowerCase() === normalizedEmail);

  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({
      success: false,
      message: 'Invalid email or password.',
    });
  }

  const token = signToken(user);

  return res.status(200).json({
    success: true,
    message: 'Login successful.',
    data: {
      token,
      user: sanitizeUser(user),
    },
  });
}

/**
 * GET /api/auth/me
 * Returns the authenticated user's profile.
 */
function getProfile(req, res) {
  return res.status(200).json({
    success: true,
    data: {
      user: req.user,
    },
  });
}

module.exports = {
  register,
  login,
  getProfile,
};
