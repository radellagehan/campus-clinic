
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const { JWT_SECRET } = require('../middleware/authMiddleware');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function sanitizeUser(user) {
  const { password_hash, ...safeUser } = user;
  return safeUser;
}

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
async function register(req, res, next) {
  try {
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

    const normalizedStudentId =
      student_id && String(student_id).trim() !== ''
        ? String(student_id).trim()
        : null;

    const passwordHash = await bcrypt.hash(password, 8);

    const result = await pool.query(
      `INSERT INTO public.users
        (name, email, password_hash, role, student_id, phone)
       VALUES ($1, $2, $3, 'student', $4, $5)
       RETURNING id, name, email, role, student_id, phone, created_at`,
      [
        name.trim(),
        normalizedEmail,
        passwordHash,
        normalizedStudentId,
        phone ? String(phone).trim() : null,
      ]
    );

    const newUser = result.rows[0];
    const token = signToken(newUser);

    return res.status(201).json({
      success: true,
      message: 'Student account registered successfully.',
      data: {
        token,
        user: sanitizeUser(newUser),
      },
    });
  } catch (error) {
    if (error.code === '23505') {
      const isStudentId = error.constraint === 'users_student_id_key';

      return res.status(409).json({
        success: false,
        message: isStudentId
          ? 'This student_id is already registered.'
          : 'An account with this email already exists.',
      });
    }

    return next(error);
  }
}

/**
 * POST /api/auth/login
 * Authenticates student, staff, or admin.
 */
async function login(req, res, next) {
  try {
    const { email, password } = req.body || {};

    if (
      !email ||
      typeof email !== 'string' ||
      !password ||
      typeof password !== 'string'
    ) {
      return res.status(400).json({
        success: false,
        message: 'Email and password are required.',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const result = await pool.query(
      `SELECT id, name, email, password_hash, role,
              student_id, phone, created_at
       FROM public.users
       WHERE LOWER(email) = LOWER($1)
       LIMIT 1`,
      [normalizedEmail]
    );

    const user = result.rows[0];

    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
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
  } catch (error) {
    return next(error);
  }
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
