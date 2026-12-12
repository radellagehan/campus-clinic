
const pool = require('../config/db');

const ACTIVE_APPOINTMENT_STATUSES = [
  'pending',
  'accepted',
  'rescheduled',
];

function parsePositiveId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/**
 * GET /api/services
 */
async function getAllServices(req, res, next) {
  try {
    const { active_only } = req.query;

    let query = `
      SELECT *
      FROM public.services
    `;

    if (active_only === 'true') {
      query += ' WHERE is_active = TRUE';
    }

    query += ' ORDER BY id ASC';

    const result = await pool.query(query);

    return res.status(200).json({
      success: true,
      count: result.rows.length,
      data: result.rows,
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/services/:id
 */
async function getServiceById(req, res, next) {
  try {
    const id = parsePositiveId(req.params.id);

    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Invalid service ID. Must be a positive integer.',
      });
    }

    const result = await pool.query(
      'SELECT * FROM public.services WHERE id = $1 LIMIT 1',
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: `Service with ID ${id} not found.`,
      });
    }

    return res.status(200).json({
      success: true,
      data: result.rows[0],
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/services (admin only)
 */
async function createService(req, res, next) {
  try {
    const { name, description, duration_minutes, is_active } =
      req.body || {};

    if (!name || typeof name !== 'string' || name.trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Service name is required (at least 2 characters).',
      });
    }

    if (description !== undefined && typeof description !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'Service description must be a string.',
      });
    }

    const duration = Number(duration_minutes);

    if (!Number.isInteger(duration) || duration < 5 || duration > 240) {
      return res.status(400).json({
        success: false,
        message: 'duration_minutes must be an integer between 5 and 240.',
      });
    }

    if (is_active !== undefined && typeof is_active !== 'boolean') {
      return res.status(400).json({
        success: false,
        message: 'is_active must be a boolean.',
      });
    }

    const normalizedName = name.trim();

    const duplicate = await pool.query(
      `SELECT id
       FROM public.services
       WHERE LOWER(name) = LOWER($1)
       LIMIT 1`,
      [normalizedName]
    );

    if (duplicate.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: `Service "${normalizedName}" already exists.`,
      });
    }

    const result = await pool.query(
      `INSERT INTO public.services
        (name, description, duration_minutes, is_active)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [
        normalizedName,
        description ? description.trim() : '',
        duration,
        is_active !== undefined ? is_active : true,
      ]
    );

    return res.status(201).json({
      success: true,
      message: 'Service created successfully.',
      data: result.rows[0],
    });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'This service name already exists.',
      });
    }

    return next(error);
  }
}

/**
 * PUT /api/services/:id (admin only)
 */
async function updateService(req, res, next) {
  try {
    const id = parsePositiveId(req.params.id);

    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Invalid service ID. Must be a positive integer.',
      });
    }

    const existing = await pool.query(
      'SELECT * FROM public.services WHERE id = $1 LIMIT 1',
      [id]
    );

    if (existing.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: `Service with ID ${id} not found.`,
      });
    }

    const { name, description, duration_minutes, is_active } =
      req.body || {};

    const current = existing.rows[0];

    let updatedName = current.name;
    let updatedDescription = current.description;
    let updatedDuration = current.duration_minutes;
    let updatedIsActive = current.is_active;

    if (name !== undefined) {
      if (typeof name !== 'string' || name.trim().length < 2) {
        return res.status(400).json({
          success: false,
          message: 'Service name must be at least 2 characters.',
        });
      }

      updatedName = name.trim();

      const duplicate = await pool.query(
        `SELECT id
         FROM public.services
         WHERE LOWER(name) = LOWER($1)
           AND id <> $2
         LIMIT 1`,
        [updatedName, id]
      );

      if (duplicate.rows.length > 0) {
        return res.status(409).json({
          success: false,
          message: `Another service named "${updatedName}" already exists.`,
        });
      }
    }

    if (description !== undefined) {
      if (typeof description !== 'string') {
        return res.status(400).json({
          success: false,
          message: 'Service description must be a string.',
        });
      }

      updatedDescription = description.trim();
    }

    if (duration_minutes !== undefined) {
      const duration = Number(duration_minutes);

      if (!Number.isInteger(duration) || duration < 5 || duration > 240) {
        return res.status(400).json({
          success: false,
          message: 'duration_minutes must be an integer between 5 and 240.',
        });
      }

      updatedDuration = duration;
    }

    if (is_active !== undefined) {
      if (typeof is_active !== 'boolean') {
        return res.status(400).json({
          success: false,
          message: 'is_active must be a boolean.',
        });
      }

      updatedIsActive = is_active;
    }

    const result = await pool.query(
      `UPDATE public.services
       SET name = $1,
           description = $2,
           duration_minutes = $3,
           is_active = $4,
           updated_at = NOW()
       WHERE id = $5
       RETURNING *`,
      [
        updatedName,
        updatedDescription,
        updatedDuration,
        updatedIsActive,
        id,
      ]
    );

    return res.status(200).json({
      success: true,
      message: 'Service updated successfully.',
      data: result.rows[0],
    });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'This service name already exists.',
      });
    }

    return next(error);
  }
}

/**
 * DELETE /api/services/:id (admin only)
 */
async function deleteService(req, res, next) {
  try {
    const id = parsePositiveId(req.params.id);

    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Invalid service ID. Must be a positive integer.',
      });
    }

    const existing = await pool.query(
      'SELECT * FROM public.services WHERE id = $1 LIMIT 1',
      [id]
    );

    if (existing.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: `Service with ID ${id} not found.`,
      });
    }

    const activeAppointments = await pool.query(
      `SELECT id
       FROM public.appointments
       WHERE service_id = $1
         AND status::text = ANY($2::text[])
       LIMIT 1`,
      [id, ACTIVE_APPOINTMENT_STATUSES]
    );

    if (activeAppointments.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'Cannot delete service with active appointments. Deactivate it instead.',
      });
    }

    const existingSlots = await pool.query(
      `SELECT id
       FROM public.slots
       WHERE service_id = $1
       LIMIT 1`,
      [id]
    );

    if (existingSlots.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'Cannot delete service that still has scheduled slots. Delete slots first or deactivate the service.',
      });
    }

    const result = await pool.query(
      `DELETE FROM public.services
       WHERE id = $1
       RETURNING *`,
      [id]
    );

    return res.status(200).json({
      success: true,
      message: 'Service deleted successfully.',
      data: result.rows[0],
    });
  } catch (error) {
    if (error.code === '23503') {
      return res.status(409).json({
        success: false,
        message: 'Cannot delete service because it is still referenced by other records.',
      });
    }

    return next(error);
  }
}

module.exports = {
  getAllServices,
  getServiceById,
  createService,
  updateService,
  deleteService,
};
