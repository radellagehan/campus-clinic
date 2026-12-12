const pool = require('../config/db');

const ACTIVE_APPOINTMENT_STATUSES = ['pending', 'accepted', 'rescheduled'];

const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

function parsePositiveId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function isValidCalendarDate(dateStr) {
  if (typeof dateStr !== 'string' || !DATE_REGEX.test(dateStr)) return false;

  const [year, month, day] = dateStr.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));

  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

function validateTimeRange(startTime, endTime) {
  if (
    typeof startTime !== 'string' ||
    typeof endTime !== 'string' ||
    !TIME_REGEX.test(startTime) ||
    !TIME_REGEX.test(endTime)
  ) {
    return 'start_time and end_time must follow 24-hour HH:MM format (e.g. 09:00).';
  }

  if (startTime >= endTime) {
    return 'end_time must be strictly later than start_time.';
  }

  return null;
}

async function getSlotWithBookingInfo(slotId) {
  const result = await pool.query(
    `SELECT
       s.id,
       s.service_id,
       s.date::text AS date,
       TO_CHAR(s.start_time, 'HH24:MI') AS start_time,
       TO_CHAR(s.end_time, 'HH24:MI') AS end_time,
       s.capacity,
       s.is_active,
       s.created_at,
       s.updated_at,
       COALESCE(bookings.booked_count, 0)::int AS booked_count,
       GREATEST(s.capacity - COALESCE(bookings.booked_count, 0), 0)::int AS remaining_capacity
     FROM public.slots s
     LEFT JOIN LATERAL (
       SELECT COUNT(*)::int AS booked_count
       FROM public.appointments a
       WHERE a.slot_id = s.id
         AND a.status::text = ANY($1::text[])
     ) bookings ON TRUE
     WHERE s.id = $2`,
    [ACTIVE_APPOINTMENT_STATUSES, slotId]
  );

  return result.rows[0] || null;
}

async function hasOverlappingSlot(serviceId, date, startTime, endTime, excludeSlotId = null) {
  const result = await pool.query(
    `SELECT id
     FROM public.slots
     WHERE service_id = $1
       AND date = $2::date
       AND start_time < $4::time
       AND end_time > $3::time
       AND ($5::int IS NULL OR id <> $5)
     LIMIT 1`,
    [serviceId, date, startTime, endTime, excludeSlotId]
  );

  return result.rowCount > 0;
}

/**
 * GET /api/slots
 */
async function getAllSlots(req, res) {
  try {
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

    const conditions = [];
    const values = [ACTIVE_APPOINTMENT_STATUSES];

    if (service_id !== undefined) {
      values.push(Number(service_id));
      conditions.push(`s.service_id = $${values.length}`);
    }

    if (date !== undefined) {
      values.push(date);
      conditions.push(`s.date = $${values.length}::date`);
    }

    if (active_only === 'true' || available_only === 'true') {
      conditions.push('s.is_active = TRUE');
    }

    if (available_only === 'true') {
      conditions.push('s.capacity > COALESCE(bookings.booked_count, 0)');
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const result = await pool.query(
      `SELECT
         s.id,
         s.service_id,
         s.date::text AS date,
         TO_CHAR(s.start_time, 'HH24:MI') AS start_time,
         TO_CHAR(s.end_time, 'HH24:MI') AS end_time,
         s.capacity,
         s.is_active,
         s.created_at,
         s.updated_at,
         COALESCE(bookings.booked_count, 0)::int AS booked_count,
         GREATEST(s.capacity - COALESCE(bookings.booked_count, 0), 0)::int AS remaining_capacity
       FROM public.slots s
       LEFT JOIN LATERAL (
         SELECT COUNT(*)::int AS booked_count
         FROM public.appointments a
         WHERE a.slot_id = s.id
           AND a.status::text = ANY($1::text[])
       ) bookings ON TRUE
       ${whereClause}
       ORDER BY s.date ASC, s.start_time ASC`,
      values
    );

    return res.status(200).json({
      success: true,
      count: result.rows.length,
      data: result.rows,
    });
  } catch (error) {
    console.error('getAllSlots error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve slots.',
    });
  }
}

/**
 * GET /api/slots/:id
 */
async function getSlotById(req, res) {
  try {
    const id = parsePositiveId(req.params.id);

    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Invalid slot ID. Must be a positive integer.',
      });
    }

    const slot = await getSlotWithBookingInfo(id);

    if (!slot) {
      return res.status(404).json({
        success: false,
        message: `Slot with ID ${id} not found.`,
      });
    }

    return res.status(200).json({
      success: true,
      data: slot,
    });
  } catch (error) {
    console.error('getSlotById error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve slot.',
    });
  }
}

/**
 * POST /api/slots (admin only; authorization is handled by the route middleware)
 */
async function createSlot(req, res) {
  try {
    const { service_id, date, start_time, end_time, capacity, is_active } = req.body || {};

    const serviceId = parsePositiveId(service_id);

    if (!serviceId) {
      return res.status(400).json({
        success: false,
        message: 'Valid service_id (positive integer) is required.',
      });
    }

    const serviceResult = await pool.query(
      'SELECT id FROM public.services WHERE id = $1',
      [serviceId]
    );

    if (serviceResult.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: `Service with ID ${serviceId} not found.`,
      });
    }

    if (!isValidCalendarDate(date)) {
      return res.status(400).json({
        success: false,
        message: 'date must be a valid calendar date in YYYY-MM-DD format.',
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

    const overlaps = await hasOverlappingSlot(
      serviceId,
      date,
      start_time,
      end_time
    );

    if (overlaps) {
      return res.status(409).json({
        success: false,
        message: 'An overlapping slot already exists for this service on the selected date.',
      });
    }

    const insertResult = await pool.query(
      `INSERT INTO public.slots
         (service_id, date, start_time, end_time, capacity, is_active)
       VALUES ($1, $2::date, $3::time, $4::time, $5, $6)
       RETURNING id`,
      [
        serviceId,
        date,
        start_time,
        end_time,
        parsedCapacity,
        is_active !== undefined ? is_active : true,
      ]
    );

    const newSlot = await getSlotWithBookingInfo(insertResult.rows[0].id);

    return res.status(201).json({
      success: true,
      message: 'Slot created successfully.',
      data: newSlot,
    });
  } catch (error) {
    console.error('createSlot error:', error);

    if (error.code === '23503') {
      return res.status(400).json({
        success: false,
        message: 'The selected service does not exist.',
      });
    }

    if (error.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'A slot already exists for this service, date, and start time.',
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Failed to create slot.',
    });
  }
}

/**
 * PUT /api/slots/:id (admin only; authorization is handled by the route middleware)
 */
async function updateSlot(req, res) {
  try {
    const id = parsePositiveId(req.params.id);

    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Invalid slot ID. Must be a positive integer.',
      });
    }

    const existingResult = await pool.query(
      `SELECT
         id,
         service_id,
         date::text AS date,
         TO_CHAR(start_time, 'HH24:MI') AS start_time,
         TO_CHAR(end_time, 'HH24:MI') AS end_time,
         capacity,
         is_active
       FROM public.slots
       WHERE id = $1`,
      [id]
    );

    if (existingResult.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: `Slot with ID ${id} not found.`,
      });
    }

    const slot = existingResult.rows[0];
    const { service_id, date, start_time, end_time, capacity, is_active } = req.body || {};

    const nextServiceId =
      service_id !== undefined ? parsePositiveId(service_id) : slot.service_id;

    if (!nextServiceId) {
      return res.status(400).json({
        success: false,
        message: 'service_id must be a positive integer.',
      });
    }

    const serviceResult = await pool.query(
      'SELECT id FROM public.services WHERE id = $1',
      [nextServiceId]
    );

    if (serviceResult.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: `Service with ID ${nextServiceId} not found.`,
      });
    }

    const nextDate = date !== undefined ? date : String(slot.date).slice(0, 10);

    if (!isValidCalendarDate(nextDate)) {
      return res.status(400).json({
        success: false,
        message: 'date must be a valid calendar date in YYYY-MM-DD format.',
      });
    }

    const nextStart = start_time !== undefined ? start_time : slot.start_time;
    const nextEnd = end_time !== undefined ? end_time : slot.end_time;
    const timeError = validateTimeRange(nextStart, nextEnd);

    if (timeError) {
      return res.status(400).json({
        success: false,
        message: timeError,
      });
    }

    let nextCapacity = Number(slot.capacity);

    if (capacity !== undefined) {
      const parsedCapacity = Number(capacity);

      if (!Number.isInteger(parsedCapacity) || parsedCapacity < 1 || parsedCapacity > 100) {
        return res.status(400).json({
          success: false,
          message: 'capacity must be an integer between 1 and 100.',
        });
      }

      const bookingResult = await pool.query(
        `SELECT COUNT(*)::int AS booked_count
         FROM public.appointments
         WHERE slot_id = $1
           AND status::text = ANY($2::text[])`,
        [id, ACTIVE_APPOINTMENT_STATUSES]
      );

      const currentBookings = bookingResult.rows[0].booked_count;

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

    const overlaps = await hasOverlappingSlot(
      nextServiceId,
      nextDate,
      nextStart,
      nextEnd,
      id
    );

    if (overlaps) {
      return res.status(409).json({
        success: false,
        message: 'Updated slot overlaps with an existing slot for this service and date.',
      });
    }

    await pool.query(
      `UPDATE public.slots
       SET service_id = $1,
           date = $2::date,
           start_time = $3::time,
           end_time = $4::time,
           capacity = $5,
           is_active = $6,
           updated_at = NOW()
       WHERE id = $7`,
      [
        nextServiceId,
        nextDate,
        nextStart,
        nextEnd,
        nextCapacity,
        is_active !== undefined ? is_active : slot.is_active,
        id,
      ]
    );

    const updatedSlot = await getSlotWithBookingInfo(id);

    return res.status(200).json({
      success: true,
      message: 'Slot updated successfully.',
      data: updatedSlot,
    });
  } catch (error) {
    console.error('updateSlot error:', error);

    if (error.code === '23503') {
      return res.status(400).json({
        success: false,
        message: 'The selected service does not exist.',
      });
    }

    if (error.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'A slot already exists for this service, date, and start time.',
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Failed to update slot.',
    });
  }
}

/**
 * DELETE /api/slots/:id (admin only; authorization is handled by the route middleware)
 */
async function deleteSlot(req, res) {
  try {
    const id = parsePositiveId(req.params.id);

    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Invalid slot ID. Must be a positive integer.',
      });
    }

    const bookingResult = await pool.query(
      `SELECT COUNT(*)::int AS booked_count
       FROM public.appointments
       WHERE slot_id = $1
         AND status::text = ANY($2::text[])`,
      [id, ACTIVE_APPOINTMENT_STATUSES]
    );

    const activeBookings = bookingResult.rows[0].booked_count;

    if (activeBookings > 0) {
      return res.status(409).json({
        success: false,
        message: 'Cannot delete slot with active appointments. Deactivate it or reschedule appointments first.',
      });
    }

    const deleteResult = await pool.query(
      'DELETE FROM public.slots WHERE id = $1 RETURNING *',
      [id]
    );

    if (deleteResult.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: `Slot with ID ${id} not found.`,
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Slot deleted successfully.',
      data: deleteResult.rows[0],
    });
  } catch (error) {
    console.error('deleteSlot error:', error);

    // The database may still restrict deletion when historical appointments reference this slot.
    if (error.code === '23503') {
      return res.status(409).json({
        success: false,
        message: 'Cannot delete this slot because appointment records still reference it.',
      });
    }

    return res.status(500).json({
      success: false,
      message: 'Failed to delete slot.',
    });
  }
}

module.exports = {
  getAllSlots,
  getSlotById,
  createSlot,
  updateSlot,
  deleteSlot,
};
