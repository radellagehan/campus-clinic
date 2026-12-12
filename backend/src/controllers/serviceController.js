const { db, getNextId, ACTIVE_APPOINTMENT_STATUSES } = require('../config/database');

function parsePositiveId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/**
 * GET /api/services
 */
function getAllServices(req, res) {
  const { active_only } = req.query;
  let services = [...db.services];

  if (active_only === 'true') {
    services = services.filter((s) => s.is_active);
  }

  return res.status(200).json({
    success: true,
    count: services.length,
    data: services,
  });
}

/**
 * GET /api/services/:id
 */
function getServiceById(req, res) {
  const id = parsePositiveId(req.params.id);
  if (!id) {
    return res.status(400).json({
      success: false,
      message: 'Invalid service ID. Must be a positive integer.',
    });
  }

  const service = db.services.find((s) => s.id === id);
  if (!service) {
    return res.status(404).json({
      success: false,
      message: `Service with ID ${id} not found.`,
    });
  }

  return res.status(200).json({
    success: true,
    data: service,
  });
}

/**
 * POST /api/services (admin only)
 */
function createService(req, res) {
  const { name, description, duration_minutes, is_active } = req.body || {};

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

  const normalizedName = name.trim().toLowerCase();
  const duplicate = db.services.find((s) => s.name.toLowerCase() === normalizedName);
  if (duplicate) {
    return res.status(409).json({
      success: false,
      message: `Service "${name.trim()}" already exists.`,
    });
  }

  const now = new Date().toISOString();
  const newService = {
    id: getNextId('services'),
    name: name.trim(),
    description: description ? description.trim() : '',
    duration_minutes: duration,
    is_active: is_active !== undefined ? is_active : true,
    created_at: now,
    updated_at: now,
  };

  db.services.push(newService);

  return res.status(201).json({
    success: true,
    message: 'Service created successfully.',
    data: newService,
  });
}

/**
 * PUT /api/services/:id (admin only)
 */
function updateService(req, res) {
  const id = parsePositiveId(req.params.id);
  if (!id) {
    return res.status(400).json({
      success: false,
      message: 'Invalid service ID. Must be a positive integer.',
    });
  }

  const service = db.services.find((s) => s.id === id);
  if (!service) {
    return res.status(404).json({
      success: false,
      message: `Service with ID ${id} not found.`,
    });
  }

  const { name, description, duration_minutes, is_active } = req.body || {};

  if (name !== undefined) {
    if (typeof name !== 'string' || name.trim().length < 2) {
      return res.status(400).json({
        success: false,
        message: 'Service name must be at least 2 characters.',
      });
    }
    const normalizedName = name.trim().toLowerCase();
    const duplicate = db.services.find(
      (s) => s.id !== id && s.name.toLowerCase() === normalizedName
    );
    if (duplicate) {
      return res.status(409).json({
        success: false,
        message: `Another service named "${name.trim()}" already exists.`,
      });
    }
    service.name = name.trim();
  }

  if (description !== undefined) {
    if (typeof description !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'Service description must be a string.',
      });
    }
    service.description = description.trim();
  }

  if (duration_minutes !== undefined) {
    const duration = Number(duration_minutes);
    if (!Number.isInteger(duration) || duration < 5 || duration > 240) {
      return res.status(400).json({
        success: false,
        message: 'duration_minutes must be an integer between 5 and 240.',
      });
    }
    service.duration_minutes = duration;
  }

  if (is_active !== undefined) {
    if (typeof is_active !== 'boolean') {
      return res.status(400).json({
        success: false,
        message: 'is_active must be a boolean.',
      });
    }
    service.is_active = is_active;
  }

  service.updated_at = new Date().toISOString();

  return res.status(200).json({
    success: true,
    message: 'Service updated successfully.',
    data: service,
  });
}

/**
 * DELETE /api/services/:id (admin only)
 */
function deleteService(req, res) {
  const id = parsePositiveId(req.params.id);
  if (!id) {
    return res.status(400).json({
      success: false,
      message: 'Invalid service ID. Must be a positive integer.',
    });
  }

  const index = db.services.findIndex((s) => s.id === id);
  if (index === -1) {
    return res.status(404).json({
      success: false,
      message: `Service with ID ${id} not found.`,
    });
  }

  const hasActiveAppointments = db.appointments.some(
    (apt) => apt.service_id === id && ACTIVE_APPOINTMENT_STATUSES.includes(apt.status)
  );
  if (hasActiveAppointments) {
    return res.status(409).json({
      success: false,
      message: 'Cannot delete service with active appointments. Deactivate it instead.',
    });
  }

  const hasSlots = db.slots.some((slot) => slot.service_id === id);
  if (hasSlots) {
    return res.status(409).json({
      success: false,
      message: 'Cannot delete service that still has scheduled slots. Delete slots first or deactivate the service.',
    });
  }

  const [deleted] = db.services.splice(index, 1);

  return res.status(200).json({
    success: true,
    message: 'Service deleted successfully.',
    data: deleted,
  });
}

module.exports = {
  getAllServices,
  getServiceById,
  createService,
  updateService,
  deleteService,
};
