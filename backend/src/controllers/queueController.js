const {
  db,
  QUEUE_STATUSES,
  enrichQueueEntry,
  createQueueEntryForAppointment,
} = require('../config/database');

function parsePositiveId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

/**
 * GET /api/queue
 * Returns queue entries sorted by queue_date and sequence_number.
 */
function getQueue(req, res) {
  const { date, service_id, status } = req.query;

  if (service_id !== undefined && !parsePositiveId(service_id)) {
    return res.status(400).json({
      success: false,
      message: 'service_id query parameter must be a positive integer.',
    });
  }

  if (status !== undefined && !QUEUE_STATUSES.includes(status)) {
    return res.status(400).json({
      success: false,
      message: `Invalid queue status. Allowed values: ${QUEUE_STATUSES.join(', ')}.`,
    });
  }

  let entries = [...db.queue_entries];

  if (date !== undefined) {
    entries = entries.filter((q) => q.queue_date === date);
  }

  if (service_id !== undefined) {
    entries = entries.filter((q) => q.service_id === Number(service_id));
  }

  if (status !== undefined) {
    entries = entries.filter((q) => q.status === status);
  }

  entries.sort((a, b) => {
    if (a.queue_date !== b.queue_date) return a.queue_date.localeCompare(b.queue_date);
    if (a.sequence_number !== b.sequence_number) return a.sequence_number - b.sequence_number;
    return a.id - b.id;
  });

  const data = entries.map(enrichQueueEntry);

  return res.status(200).json({
    success: true,
    count: data.length,
    data,
  });
}

/**
 * GET /api/queue/:id
 */
function getQueueEntryById(req, res) {
  const id = parsePositiveId(req.params.id);
  if (!id) {
    return res.status(400).json({
      success: false,
      message: 'Invalid queue entry ID. Must be a positive integer.',
    });
  }

  const entry = db.queue_entries.find((q) => q.id === id);
  if (!entry) {
    return res.status(404).json({
      success: false,
      message: `Queue entry with ID ${id} not found.`,
    });
  }

  return res.status(200).json({
    success: true,
    data: enrichQueueEntry(entry),
  });
}

/**
 * POST /api/queue (staff/admin only)
 * Manually adds an accepted or rescheduled appointment to the service queue.
 */
function enqueueAppointment(req, res) {
  const appointmentId = parsePositiveId(req.body && req.body.appointment_id);
  if (!appointmentId) {
    return res.status(400).json({
      success: false,
      message: 'Valid appointment_id (positive integer) is required.',
    });
  }

  const appointment = db.appointments.find((apt) => apt.id === appointmentId);
  if (!appointment) {
    return res.status(404).json({
      success: false,
      message: `Appointment with ID ${appointmentId} not found.`,
    });
  }

  if (!['accepted', 'rescheduled'].includes(appointment.status)) {
    return res.status(400).json({
      success: false,
      message: `Only accepted or rescheduled appointments can be queued. Current status: "${appointment.status}".`,
    });
  }

  const existing = db.queue_entries.find((q) => q.appointment_id === appointment.id);
  if (existing) {
    return res.status(409).json({
      success: false,
      message: `Appointment ${appointment.booking_code} is already in the queue (${existing.queue_number}).`,
    });
  }

  const entry = createQueueEntryForAppointment(appointment);

  return res.status(201).json({
    success: true,
    message: 'Appointment added to service queue.',
    data: enrichQueueEntry(entry),
  });
}

/**
 * PATCH /api/queue/:id/status (staff/admin only)
 */
function updateQueueStatus(req, res) {
  const id = parsePositiveId(req.params.id);
  if (!id) {
    return res.status(400).json({
      success: false,
      message: 'Invalid queue entry ID. Must be a positive integer.',
    });
  }

  const entry = db.queue_entries.find((q) => q.id === id);
  if (!entry) {
    return res.status(404).json({
      success: false,
      message: `Queue entry with ID ${id} not found.`,
    });
  }

  const { status } = req.body || {};
  if (!status || !QUEUE_STATUSES.includes(status)) {
    return res.status(400).json({
      success: false,
      message: `Invalid queue status. Allowed values: ${QUEUE_STATUSES.join(', ')}.`,
    });
  }

  const now = new Date().toISOString();
  entry.status = status;
  entry.updated_at = now;

  if (status === 'called' && !entry.called_at) {
    entry.called_at = now;
  } else if (status === 'serving') {
    if (!entry.called_at) entry.called_at = now;
    entry.served_at = now;
  } else if (status === 'completed') {
    if (!entry.called_at) entry.called_at = now;
    if (!entry.served_at) entry.served_at = now;
    entry.completed_at = now;
  }

  return res.status(200).json({
    success: true,
    message: `Queue entry ${entry.queue_number} updated to "${status}".`,
    data: enrichQueueEntry(entry),
  });
}

/**
 * POST /api/queue/call-next (staff/admin only)
 * Calls the next waiting entry (optionally filtered by service_id and date).
 */
function callNextInQueue(req, res) {
  const serviceIdRaw = (req.body && req.body.service_id) || req.query.service_id;
  const dateFilter = (req.body && req.body.date) || req.query.date;

  if (serviceIdRaw !== undefined && !parsePositiveId(serviceIdRaw)) {
    return res.status(400).json({
      success: false,
      message: 'service_id must be a positive integer.',
    });
  }

  let waiting = db.queue_entries.filter((q) => q.status === 'waiting');

  if (serviceIdRaw !== undefined) {
    waiting = waiting.filter((q) => q.service_id === Number(serviceIdRaw));
  }
  if (dateFilter !== undefined) {
    waiting = waiting.filter((q) => q.queue_date === dateFilter);
  }

  waiting.sort((a, b) => {
    if (a.queue_date !== b.queue_date) return a.queue_date.localeCompare(b.queue_date);
    if (a.sequence_number !== b.sequence_number) return a.sequence_number - b.sequence_number;
    return a.id - b.id;
  });

  if (waiting.length === 0) {
    return res.status(404).json({
      success: false,
      message: 'No waiting entries found in the queue.',
    });
  }

  const nextEntry = waiting[0];
  const now = new Date().toISOString();
  nextEntry.status = 'called';
  nextEntry.called_at = now;
  nextEntry.updated_at = now;

  return res.status(200).json({
    success: true,
    message: `Called next ticket: ${nextEntry.queue_number}.`,
    data: enrichQueueEntry(nextEntry),
  });
}

module.exports = {
  getQueue,
  getQueueEntryById,
  enqueueAppointment,
  updateQueueStatus,
  callNextInQueue,
};
