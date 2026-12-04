const {
  db,
  APPOINTMENT_STATUSES,
  ACTIVE_APPOINTMENT_STATUSES,
  ACTIVE_QUEUE_STATUSES,
  getNextId,
  getSlotBookingCount,
  enrichAppointment,
  createQueueEntryForAppointment,
} = require('../config/database');

const FORBIDDEN_MEDICAL_FIELDS = [
  'medical_records',
  'medical_record',
  'prescriptions',
  'prescription',
  'diagnosis',
];

function parsePositiveId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function hasUserTimeOverlap(userId, targetSlot, excludeAppointmentId = null) {
  return db.appointments.some((apt) => {
    if (apt.user_id !== userId) return false;
    if (!ACTIVE_APPOINTMENT_STATUSES.includes(apt.status)) return false;
    if (excludeAppointmentId !== null && apt.id === excludeAppointmentId) return false;

    if (apt.slot_id === targetSlot.id) return true;

    const existingSlot = db.slots.find((s) => s.id === apt.slot_id);
    if (!existingSlot || existingSlot.date !== targetSlot.date) return false;

    return targetSlot.start_time < existingSlot.end_time && targetSlot.end_time > existingSlot.start_time;
  });
}

/**
 * GET /api/appointments
 * Students see only their own appointments; staff/admin see all (with optional filters).
 */
function getAppointments(req, res) {
  const { status, service_id, date, user_id } = req.query;

  if (status !== undefined && !APPOINTMENT_STATUSES.includes(status)) {
    return res.status(400).json({
      success: false,
      message: `Invalid status filter. Allowed values: ${APPOINTMENT_STATUSES.join(', ')}.`,
    });
  }

  if (service_id !== undefined && !parsePositiveId(service_id)) {
    return res.status(400).json({
      success: false,
      message: 'service_id query parameter must be a positive integer.',
    });
  }

  if (user_id !== undefined && !parsePositiveId(user_id)) {
    return res.status(400).json({
      success: false,
      message: 'user_id query parameter must be a positive integer.',
    });
  }

  let results = [...db.appointments];

  if (req.user.role === 'student') {
    results = results.filter((apt) => apt.user_id === req.user.id);
  } else if (user_id !== undefined) {
    results = results.filter((apt) => apt.user_id === Number(user_id));
  }

  if (status !== undefined) {
    results = results.filter((apt) => apt.status === status);
  }

  if (service_id !== undefined) {
    results = results.filter((apt) => apt.service_id === Number(service_id));
  }

  if (date !== undefined) {
    results = results.filter((apt) => {
      const slot = db.slots.find((s) => s.id === apt.slot_id);
      return slot && slot.date === date;
    });
  }

  const enriched = results.map(enrichAppointment);

  return res.status(200).json({
    success: true,
    count: enriched.length,
    data: enriched,
  });
}

/**
 * GET /api/appointments/:id
 */
function getAppointmentById(req, res) {
  const id = parsePositiveId(req.params.id);
  if (!id) {
    return res.status(400).json({
      success: false,
      message: 'Invalid appointment ID. Must be a positive integer.',
    });
  }

  const appointment = db.appointments.find((apt) => apt.id === id);
  if (!appointment) {
    return res.status(404).json({
      success: false,
      message: `Appointment with ID ${id} not found.`,
    });
  }

  if (req.user.role === 'student' && appointment.user_id !== req.user.id) {
    return res.status(403).json({
      success: false,
      message: 'Access denied. You can only view your own appointments.',
    });
  }

  return res.status(200).json({
    success: true,
    data: enrichAppointment(appointment),
  });
}

/**
 * POST /api/appointments
 * Books a new appointment with short_complaint_notes only.
 */
function createAppointment(req, res) {
  const body = req.body || {};

  const disallowedField = FORBIDDEN_MEDICAL_FIELDS.find((field) => body[field] !== undefined);
  if (disallowedField) {
    return res.status(400).json({
      success: false,
      message: `Field "${disallowedField}" is not permitted. Only short_complaint_notes is stored (no medical records or prescriptions).`,
    });
  }

  const serviceId = parsePositiveId(body.service_id);
  const slotId = parsePositiveId(body.slot_id);
  const { short_complaint_notes, user_id } = body;

  if (!serviceId || !slotId) {
    return res.status(400).json({
      success: false,
      message: 'Valid service_id and slot_id (positive integers) are required.',
    });
  }

  if (
    !short_complaint_notes ||
    typeof short_complaint_notes !== 'string' ||
    short_complaint_notes.trim().length < 3 ||
    short_complaint_notes.trim().length > 500
  ) {
    return res.status(400).json({
      success: false,
      message: 'short_complaint_notes is required and must be between 3 and 500 characters.',
    });
  }

  let targetUserId = req.user.id;
  if (user_id !== undefined) {
    const requestedUserId = parsePositiveId(user_id);
    if (!requestedUserId) {
      return res.status(400).json({
        success: false,
        message: 'user_id must be a positive integer.',
      });
    }
    if (req.user.role === 'student' && requestedUserId !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Students can only book appointments for themselves.',
      });
    }
    const targetUser = db.users.find((u) => u.id === requestedUserId);
    if (!targetUser) {
      return res.status(404).json({
        success: false,
        message: `User with ID ${requestedUserId} not found.`,
      });
    }
    targetUserId = requestedUserId;
  }

  const service = db.services.find((s) => s.id === serviceId);
  if (!service) {
    return res.status(404).json({
      success: false,
      message: `Service with ID ${serviceId} not found.`,
    });
  }
  if (!service.is_active) {
    return res.status(400).json({
      success: false,
      message: `Service "${service.name}" is currently inactive.`,
    });
  }

  const slot = db.slots.find((sl) => sl.id === slotId);
  if (!slot) {
    return res.status(404).json({
      success: false,
      message: `Slot with ID ${slotId} not found.`,
    });
  }
  if (!slot.is_active) {
    return res.status(400).json({
      success: false,
      message: 'The selected slot is no longer active.',
    });
  }
  if (slot.service_id !== service.id) {
    return res.status(400).json({
      success: false,
      message: `Slot ${slot.id} does not belong to service ${service.id} (${service.name}).`,
    });
  }

  // Reject full slots / overbooking
  const bookedCount = getSlotBookingCount(slot.id);
  if (bookedCount >= slot.capacity) {
    return res.status(409).json({
      success: false,
      message: 'The selected slot is already full. Please choose another available slot.',
    });
  }

  // Prevent double booking (same slot or overlapping time on the same date)
  if (hasUserTimeOverlap(targetUserId, slot)) {
    return res.status(409).json({
      success: false,
      message: 'Double booking is not allowed. You already have an active appointment in this slot or overlapping time.',
    });
  }

  const nextId = getNextId('appointments');
  const now = new Date().toISOString();

  const newAppointment = {
    id: nextId,
    booking_code: `APT-${1000 + nextId}`,
    user_id: targetUserId,
    service_id: service.id,
    slot_id: slot.id,
    short_complaint_notes: short_complaint_notes.trim(),
    status: 'pending',
    staff_notes: null,
    created_at: now,
    updated_at: now,
  };

  db.appointments.push(newAppointment);

  return res.status(201).json({
    success: true,
    message: 'Appointment booked successfully.',
    data: enrichAppointment(newAppointment),
  });
}

/**
 * Shared state transition handler for staff/admin appointment actions.
 */
function applyStaffTransition(req, res, targetStatus) {
  const id = parsePositiveId(req.params.id);
  if (!id) {
    return res.status(400).json({
      success: false,
      message: 'Invalid appointment ID. Must be a positive integer.',
    });
  }

  const appointment = db.appointments.find((apt) => apt.id === id);
  if (!appointment) {
    return res.status(404).json({
      success: false,
      message: `Appointment with ID ${id} not found.`,
    });
  }

  if (appointment.status === 'cancelled' || appointment.status === 'rejected') {
    return res.status(409).json({
      success: false,
      message: `Cannot change status of an appointment that is already "${appointment.status}".`,
    });
  }

  const { staff_notes, new_slot_id, slot_id } = req.body || {};
  if (staff_notes !== undefined && staff_notes !== null && typeof staff_notes !== 'string') {
    return res.status(400).json({
      success: false,
      message: 'staff_notes must be a string.',
    });
  }

  if (targetStatus === 'accepted') {
    appointment.status = 'accepted';
    if (staff_notes !== undefined) {
      appointment.staff_notes = staff_notes ? staff_notes.trim() : null;
    }
    appointment.updated_at = new Date().toISOString();
    createQueueEntryForAppointment(appointment);

    return res.status(200).json({
      success: true,
      message: 'Appointment accepted and added to service queue.',
      data: enrichAppointment(appointment),
    });
  }

  if (targetStatus === 'rejected') {
    appointment.status = 'rejected';
    if (staff_notes !== undefined) {
      appointment.staff_notes = staff_notes ? staff_notes.trim() : null;
    }
    appointment.updated_at = new Date().toISOString();

    const queueEntry = db.queue_entries.find(
      (q) => q.appointment_id === appointment.id && ACTIVE_QUEUE_STATUSES.includes(q.status)
    );
    if (queueEntry) {
      queueEntry.status = 'skipped';
      queueEntry.updated_at = appointment.updated_at;
    }

    return res.status(200).json({
      success: true,
      message: 'Appointment rejected.',
      data: enrichAppointment(appointment),
    });
  }

  if (targetStatus === 'rescheduled') {
    const requestedSlotId = parsePositiveId(new_slot_id !== undefined ? new_slot_id : slot_id);
    if (!requestedSlotId) {
      return res.status(400).json({
        success: false,
        message: 'new_slot_id (positive integer) is required to reschedule an appointment.',
      });
    }

    if (requestedSlotId === appointment.slot_id) {
      return res.status(400).json({
        success: false,
        message: 'new_slot_id must be different from the current slot_id.',
      });
    }

    const newSlot = db.slots.find((sl) => sl.id === requestedSlotId);
    if (!newSlot) {
      return res.status(404).json({
        success: false,
        message: `Target slot with ID ${requestedSlotId} not found.`,
      });
    }
    if (!newSlot.is_active) {
      return res.status(400).json({
        success: false,
        message: 'Target slot is inactive.',
      });
    }
    if (newSlot.service_id !== appointment.service_id) {
      return res.status(400).json({
        success: false,
        message: 'Target slot must belong to the same service as the appointment.',
      });
    }

    const bookedCount = getSlotBookingCount(newSlot.id, appointment.id);
    if (bookedCount >= newSlot.capacity) {
      return res.status(409).json({
        success: false,
        message: 'Target slot is already full. Cannot reschedule to a full slot.',
      });
    }

    if (hasUserTimeOverlap(appointment.user_id, newSlot, appointment.id)) {
      return res.status(409).json({
        success: false,
        message: 'Student already has another overlapping appointment at the target slot time.',
      });
    }

    appointment.slot_id = newSlot.id;
    appointment.status = 'rescheduled';
    if (staff_notes !== undefined) {
      appointment.staff_notes = staff_notes ? staff_notes.trim() : null;
    }
    appointment.updated_at = new Date().toISOString();

    const queueEntry = db.queue_entries.find((q) => q.appointment_id === appointment.id);
    if (queueEntry && ACTIVE_QUEUE_STATUSES.includes(queueEntry.status)) {
      queueEntry.queue_date = newSlot.date;
      queueEntry.updated_at = appointment.updated_at;
    }

    return res.status(200).json({
      success: true,
      message: 'Appointment rescheduled successfully.',
      data: enrichAppointment(appointment),
    });
  }

  return res.status(400).json({
    success: false,
    message: 'Unsupported status transition.',
  });
}

/**
 * PATCH /api/appointments/:id/status (staff/admin)
 */
function updateAppointmentStatus(req, res) {
  const { status } = req.body || {};
  const allowedStaffStatuses = ['accepted', 'rejected', 'rescheduled', 'cancelled'];

  if (!status || !allowedStaffStatuses.includes(status)) {
    return res.status(400).json({
      success: false,
      message: `Invalid status. Allowed values: ${allowedStaffStatuses.join(', ')}.`,
    });
  }

  if (status === 'cancelled') {
    return cancelAppointment(req, res);
  }

  return applyStaffTransition(req, res, status);
}

/**
 * PATCH /api/appointments/:id/accept (staff/admin)
 */
function acceptAppointment(req, res) {
  return applyStaffTransition(req, res, 'accepted');
}

/**
 * PATCH /api/appointments/:id/reject (staff/admin)
 */
function rejectAppointment(req, res) {
  return applyStaffTransition(req, res, 'rejected');
}

/**
 * PATCH /api/appointments/:id/reschedule (staff/admin)
 */
function rescheduleAppointment(req, res) {
  return applyStaffTransition(req, res, 'rescheduled');
}

/**
 * PATCH /api/appointments/:id/cancel (owning student, staff, or admin)
 */
function cancelAppointment(req, res) {
  const id = parsePositiveId(req.params.id);
  if (!id) {
    return res.status(400).json({
      success: false,
      message: 'Invalid appointment ID. Must be a positive integer.',
    });
  }

  const appointment = db.appointments.find((apt) => apt.id === id);
  if (!appointment) {
    return res.status(404).json({
      success: false,
      message: `Appointment with ID ${id} not found.`,
    });
  }

  if (req.user.role === 'student' && appointment.user_id !== req.user.id) {
    return res.status(403).json({
      success: false,
      message: 'Access denied. You can only cancel your own appointments.',
    });
  }

  if (appointment.status === 'cancelled' || appointment.status === 'rejected') {
    return res.status(409).json({
      success: false,
      message: `Appointment is already "${appointment.status}".`,
    });
  }

  const { staff_notes } = req.body || {};
  appointment.status = 'cancelled';
  if (req.user.role !== 'student' && staff_notes !== undefined && typeof staff_notes === 'string') {
    appointment.staff_notes = staff_notes.trim();
  }
  appointment.updated_at = new Date().toISOString();

  const queueEntry = db.queue_entries.find(
    (q) => q.appointment_id === appointment.id && ACTIVE_QUEUE_STATUSES.includes(q.status)
  );
  if (queueEntry) {
    queueEntry.status = 'skipped';
    queueEntry.updated_at = appointment.updated_at;
  }

  return res.status(200).json({
    success: true,
    message: 'Appointment cancelled successfully.',
    data: enrichAppointment(appointment),
  });
}

module.exports = {
  getAppointments,
  getAppointmentById,
  createAppointment,
  updateAppointmentStatus,
  acceptAppointment,
  rejectAppointment,
  rescheduleAppointment,
  cancelAppointment,
};
