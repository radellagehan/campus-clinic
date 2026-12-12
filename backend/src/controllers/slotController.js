const {
  db,
  getNextId,
  getSlotBookingCount,
  enrichSlot,
  ACTIVE_APPOINTMENT_STATUSES,
} = require('../config/database');

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

function parsePositiveId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function isValidCalendarDate(dateStr) {
  if (!DATE_REGEX.test(dateStr)) return false;
  const [year, month, day] = dateStr.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

function validateTimeRange(startTime, endTime) {
  if (!TIME_REGEX.test(startTime) || !TIME_REGEX.test(endTime)) {
    return 'start_time and end_time must follow 24-hour HH:MM format (e.g. 09:00).';
  }
  if (startTime >= endTime) {
    return 'end_time must be strictly later than start_time.';
  }
  return null;
}

function hasOverlappingSlot(serviceId, date, startTime, endTime, excludeSlotId = null) {
  return db.slots.some(
    (s) =>
      s.service_id === Number(serviceId) &&
      s.date === date &&
      (excludeSlotId === null || s.id !== Number(excludeSlotId)) &&
      startTime < s.end_time &&
      endTime > s.start_time
  );
}

/**
 * GET /api/slots
 */
function getAllSlots(req, res) {
  const { service_id, date, available_only, active_only } = req.query;

  if (service_id !== undefined && !parsePositiveId(service_id)) {
    return res.status(400).json({
      success: false,
      message: 'service_id query parameter must be a positive integer.',
    });
  }

  if (date !== undefined && !isValidCalendarDate(date)) {
    return res.status(400).json({
      success: false,
      message: 'date query parameter must be a valid YYYY-MM-DD date.',
    });
  }

  let slots = db.slots.map(enrichSlot);

  if (service_id !== undefined) {
    slots = slots.filter((s) => s.service_id === Number(service_id));
  }
  if (date !== undefined) {
    slots = slots.filter((s) => s.date === date);
  }
  if (active_only === 'true') {
    slots = slots.filter((s) => s.is_active);
  }
  if (available_only === 'true') {
    slots = slots.filter((s) => s.is_active && s.remaining_capacity > 0);
  }

  slots.sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return a.start_time.localeCompare(b.start_time);
  });

  return res.status(200).json({
    success: true,
    count: slots.length,
    data: slots,
  });
}

/**
 * GET /api/slots/:id
 */
function getSlotById(req, res) {
  const id = parsePositiveId(req.params.id);
  if (!id) {
    return res.status(400).json({
      success: false,
      message: 'Invalid slot ID. Must be a positive integer.',
    });
  }

  const slot = db.slots.find((s) => s.id === id);
  if (!slot) {
    return res.status(404).json({
      success: false,
      message: `Slot with ID ${id} not found.`,
    });
  }

  return res.status(200).json({
    success: true,
    data: enrichSlot(slot),
  });
}

/**
 * POST /api/slots (admin only)
 */
function createSlot(req, res) {
  const { service_id, date, start_time, end_time, capacity, is_active } = req.body || {};

  const serviceId = parsePositiveId(service_id);
  if (!serviceId) {
    return res.status(400).json({
      success: false,
      message: 'Valid service_id (positive integer) is required.',
    });
  }

  const service = db.services.find((s) => s.id === serviceId);
  if (!service) {
    return res.status(404).json({
      success: false,
      message: `Service with ID ${serviceId} not found.`,
    });
  }

  if (!date || typeof date !== 'string' || !isValidCalendarDate(date)) {
    return res.status(400).json({
      success: false,
      message: 'date must be a valid calendar date in YYYY-MM-DD format.',
    });
  }

  if (!start_time || !end_time || typeof start_time !== 'string' || typeof end_time !== 'string') {
    return res.status(400).json({
      success: false,
      message: 'start_time and end_time are required in HH:MM format.',
    });
  }

  const timeError = validateTimeRange(start_time, end_time);
  if (timeError) {
    return res.status(400).json({
      success: false,
      message: timeError,
    });
  }

  const parsedCapacity = Number(capacity);
  if (!Number.isInteger(parsedCapacity) || parsedCapacity < 1 || parsedCapacity > 100) {
    return res.status(400).json({
      success: false,
      message: 'capacity must be an integer between 1 and 100.',
    });
  }

  if (is_active !== undefined && typeof is_active !== 'boolean') {
    return res.status(400).json({
      success: false,
      message: 'is_active must be a boolean.',
    });
  }

  if (hasOverlappingSlot(serviceId, date, start_time, end_time)) {
    return res.status(409).json({
      success: false,
      message: 'An overlapping slot already exists for this service on the selected date.',
    });
  }

  const now = new Date().toISOString();
  const newSlot = {
    id: getNextId('slots'),
    service_id: serviceId,
    date,
    start_time,
    end_time,
    capacity: parsedCapacity,
    is_active: is_active !== undefined ? is_active : true,
    created_at: now,
    updated_at: now,
  };

  db.slots.push(newSlot);

  return res.status(201).json({
    success: true,
    message: 'Slot created successfully.',
    data: enrichSlot(newSlot),
  });
}

/**
 * PUT /api/slots/:id (admin only)
 */
function updateSlot(req, res) {
  const id = parsePositiveId(req.params.id);
  if (!id) {
    return res.status(400).json({
      success: false,
      message: 'Invalid slot ID. Must be a positive integer.',
    });
  }

  const slot = db.slots.find((s) => s.id === id);
  if (!slot) {
    return res.status(404).json({
      success: false,
      message: `Slot with ID ${id} not found.`,
    });
  }

  const { service_id, date, start_time, end_time, capacity, is_active } = req.body || {};

  const nextServiceId = service_id !== undefined ? parsePositiveId(service_id) : slot.service_id;
  if (!nextServiceId) {
    return res.status(400).json({
      success: false,
      message: 'service_id must be a positive integer.',
    });
  }
  if (!db.services.some((s) => s.id === nextServiceId)) {
    return res.status(404).json({
      success: false,
      message: `Service with ID ${nextServiceId} not found.`,
    });
  }

  const nextDate = date !== undefined ? date : slot.date;
  if (typeof nextDate !== 'string' || !isValidCalendarDate(nextDate)) {
    return res.status(400).json({
      success: false,
      message: 'date must be a valid calendar date in YYYY-MM-DD format.',
    });
  }

  const nextStart = start_time !== undefined ? start_time : slot.start_time;
  const nextEnd = end_time !== undefined ? end_time : slot.end_time;
  if (typeof nextStart !== 'string' || typeof nextEnd !== 'string') {
    return res.status(400).json({
      success: false,
      message: 'start_time and end_time must be HH:MM strings.',
    });
  }

  const timeError = validateTimeRange(nextStart, nextEnd);
  if (timeError) {
    return res.status(400).json({
      success: false,
      message: timeError,
    });
  }

  let nextCapacity = slot.capacity;
  if (capacity !== undefined) {
    const parsedCapacity = Number(capacity);
    if (!Number.isInteger(parsedCapacity) || parsedCapacity < 1 || parsedCapacity > 100) {
      return res.status(400).json({
        success: false,
        message: 'capacity must be an integer between 1 and 100.',
      });
    }
    const currentBookings = getSlotBookingCount(slot.id);
    if (parsedCapacity < currentBookings) {
      return res.status(409).json({
        success: false,
        message: `Cannot reduce capacity to ${parsedCapacity} because ${currentBookings} active booking(s) already exist.`,
      });
    }
    nextCapacity = parsedCapacity;
  }

  if (is_active !== undefined && typeof is_active !== 'boolean') {
    return res.status(400).json({
      success: false,
      message: 'is_active must be a boolean.',
    });
  }

  if (hasOverlappingSlot(nextServiceId, nextDate, nextStart, nextEnd, id)) {
    return res.status(409).json({
      success: false,
      message: 'Updated slot overlaps with an existing slot for this service and date.',
    });
  }

  slot.service_id = nextServiceId;
  slot.date = nextDate;
  slot.start_time = nextStart;
  slot.end_time = nextEnd;
  slot.capacity = nextCapacity;
  if (is_active !== undefined) {
    slot.is_active = is_active;
  }
  slot.updated_at = new Date().toISOString();

  return res.status(200).json({
    success: true,
    message: 'Slot updated successfully.',
    data: enrichSlot(slot),
  });
}

/**
 * DELETE /api/slots/:id (admin only)
 */
function deleteSlot(req, res) {
  const id = parsePositiveId(req.params.id);
  if (!id) {
    return res.status(400).json({
      success: false,
      message: 'Invalid slot ID. Must be a positive integer.',
    });
  }

  const index = db.slots.findIndex((s) => s.id === id);
  if (index === -1) {
    return res.status(404).json({
      success: false,
      message: `Slot with ID ${id} not found.`,
    });
  }

  const hasActiveBookings = db.appointments.some(
    (apt) => apt.slot_id === id && ACTIVE_APPOINTMENT_STATUSES.includes(apt.status)
  );
  if (hasActiveBookings) {
    return res.status(409).json({
      success: false,
      message: 'Cannot delete slot with active appointments. Deactivate it or reschedule appointments first.',
    });
  }

  const [deleted] = db.slots.splice(index, 1);

  return res.status(200).json({
    success: true,
    message: 'Slot deleted successfully.',
    data: deleted,
  });
}

module.exports = {
  getAllSlots,
  getSlotById,
  createSlot,
  updateSlot,
  deleteSlot,
};
