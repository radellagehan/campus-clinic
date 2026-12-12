const bcrypt = require('bcryptjs');

const APPOINTMENT_STATUSES = ['pending', 'accepted', 'rejected', 'rescheduled', 'cancelled'];
const ACTIVE_APPOINTMENT_STATUSES = ['pending', 'accepted', 'rescheduled'];
const QUEUE_STATUSES = ['waiting', 'called', 'serving', 'completed', 'skipped'];
const ACTIVE_QUEUE_STATUSES = ['waiting', 'called', 'serving'];

const SERVICE_PREFIXES = {
  'General Consultation': 'GC',
  'Light Examination': 'LE',
  'Health Certificate': 'HC',
  Counseling: 'CS',
};

/**
 * Returns a YYYY-MM-DD string relative to the current local date.
 */
function getRelativeDate(offsetDays = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function createInitialData() {
  const now = new Date().toISOString();
  const today = getRelativeDate(0);
  const tomorrow = getRelativeDate(1);
  const dayAfter = getRelativeDate(2);

  return {
    users: [
      {
        id: 1,
        name: 'Alya Putri',
        email: 'student@campusclinic.edu',
        password_hash: bcrypt.hashSync('Student123!', 8),
        role: 'student',
        student_id: '20261001',
        phone: '081234567890',
        created_at: now,
      },
      {
        id: 2,
        name: 'Budi Santoso',
        email: 'student2@campusclinic.edu',
        password_hash: bcrypt.hashSync('Student123!', 8),
        role: 'student',
        student_id: '20261002',
        phone: '081234567891',
        created_at: now,
      },
      {
        id: 3,
        name: 'Nurse Sinta Dewi',
        email: 'staff@campusclinic.edu',
        password_hash: bcrypt.hashSync('Staff123!', 8),
        role: 'staff',
        student_id: null,
        phone: '081234567892',
        created_at: now,
      },
      {
        id: 4,
        name: 'Dr. Hendra Wijaya',
        email: 'admin@campusclinic.edu',
        password_hash: bcrypt.hashSync('Admin123!', 8),
        role: 'admin',
        student_id: null,
        phone: '081234567893',
        created_at: now,
      },
    ],

    services: [
      {
        id: 1,
        name: 'General Consultation',
        description: 'Initial health consultation with a campus doctor or nurse for general symptoms.',
        duration_minutes: 20,
        is_active: true,
        created_at: now,
        updated_at: now,
      },
      {
        id: 2,
        name: 'Light Examination',
        description: 'Vital signs check, wound dressing, blood pressure, and minor physical screening.',
        duration_minutes: 15,
        is_active: true,
        created_at: now,
        updated_at: now,
      },
      {
        id: 3,
        name: 'Health Certificate',
        description: 'Campus fitness and health certificate issuance for internships, events, or dorms.',
        duration_minutes: 15,
        is_active: true,
        created_at: now,
        updated_at: now,
      },
      {
        id: 4,
        name: 'Counseling',
        description: 'Confidential student mental wellness, stress management, and personal counseling.',
        duration_minutes: 45,
        is_active: true,
        created_at: now,
        updated_at: now,
      },
    ],

    slots: [
      {
        id: 1,
        service_id: 1,
        date: today,
        start_time: '09:00',
        end_time: '10:00',
        capacity: 3,
        is_active: true,
        created_at: now,
        updated_at: now,
      },
      {
        id: 2,
        service_id: 1,
        date: today,
        start_time: '10:00',
        end_time: '11:00',
        capacity: 1,
        is_active: true,
        created_at: now,
        updated_at: now,
      },
      {
        id: 3,
        service_id: 2,
        date: today,
        start_time: '09:00',
        end_time: '10:00',
        capacity: 4,
        is_active: true,
        created_at: now,
        updated_at: now,
      },
      {
        id: 4,
        service_id: 3,
        date: tomorrow,
        start_time: '10:00',
        end_time: '11:00',
        capacity: 5,
        is_active: true,
        created_at: now,
        updated_at: now,
      },
      {
        id: 5,
        service_id: 4,
        date: tomorrow,
        start_time: '13:00',
        end_time: '14:30',
        capacity: 2,
        is_active: true,
        created_at: now,
        updated_at: now,
      },
      {
        id: 6,
        service_id: 1,
        date: dayAfter,
        start_time: '09:00',
        end_time: '10:00',
        capacity: 4,
        is_active: true,
        created_at: now,
        updated_at: now,
      },
    ],

    appointments: [
      {
        id: 1,
        booking_code: 'APT-1001',
        user_id: 1,
        service_id: 1,
        slot_id: 1,
        short_complaint_notes: 'Mild headache and fatigue since yesterday evening.',
        status: 'accepted',
        staff_notes: 'Confirmed for morning consultation.',
        created_at: now,
        updated_at: now,
      },
      {
        id: 2,
        booking_code: 'APT-1002',
        user_id: 2,
        service_id: 1,
        slot_id: 2,
        short_complaint_notes: 'Sore throat and mild cough.',
        status: 'pending',
        staff_notes: null,
        created_at: now,
        updated_at: now,
      },
      {
        id: 3,
        booking_code: 'APT-1003',
        user_id: 1,
        service_id: 3,
        slot_id: 4,
        short_complaint_notes: 'Need campus health certificate for engineering internship.',
        status: 'rescheduled',
        staff_notes: 'Moved to tomorrow morning slot.',
        created_at: now,
        updated_at: now,
      },
    ],

    queue_entries: [
      {
        id: 1,
        appointment_id: 1,
        service_id: 1,
        user_id: 1,
        queue_number: 'GC-001',
        sequence_number: 1,
        queue_date: today,
        status: 'waiting',
        called_at: null,
        served_at: null,
        completed_at: null,
        created_at: now,
        updated_at: now,
      },
    ],
  };
}

const db = createInitialData();

function resetDatabase() {
  const fresh = createInitialData();
  db.users = fresh.users;
  db.services = fresh.services;
  db.slots = fresh.slots;
  db.appointments = fresh.appointments;
  db.queue_entries = fresh.queue_entries;
}

function getNextId(tableName) {
  const rows = db[tableName];
  if (!Array.isArray(rows) || rows.length === 0) {
    return 1;
  }
  return Math.max(...rows.map((row) => row.id)) + 1;
}

function getSlotBookingCount(slotId, excludeAppointmentId = null) {
  return db.appointments.filter(
    (apt) =>
      apt.slot_id === Number(slotId) &&
      ACTIVE_APPOINTMENT_STATUSES.includes(apt.status) &&
      (excludeAppointmentId === null || apt.id !== Number(excludeAppointmentId))
  ).length;
}

function sanitizeUser(user) {
  if (!user) return null;
  const { password_hash, ...safeUser } = user;
  return safeUser;
}

function enrichSlot(slot) {
  if (!slot) return null;
  const service = db.services.find((s) => s.id === slot.service_id);
  const booked_count = getSlotBookingCount(slot.id);
  const remaining_capacity = Math.max(0, slot.capacity - booked_count);
  return {
    ...slot,
    service_name: service ? service.name : null,
    booked_count,
    remaining_capacity,
    is_full: remaining_capacity === 0,
  };
}

function enrichAppointment(appointment) {
  if (!appointment) return null;
  const student = db.users.find((u) => u.id === appointment.user_id);
  const service = db.services.find((s) => s.id === appointment.service_id);
  const slot = db.slots.find((sl) => sl.id === appointment.slot_id);
  const queueEntry = db.queue_entries.find((q) => q.appointment_id === appointment.id);

  return {
    ...appointment,
    student: student
      ? {
          id: student.id,
          name: student.name,
          email: student.email,
          student_id: student.student_id,
          phone: student.phone,
        }
      : null,
    service: service
      ? {
          id: service.id,
          name: service.name,
          duration_minutes: service.duration_minutes,
        }
      : null,
    slot: slot
      ? {
          id: slot.id,
          date: slot.date,
          start_time: slot.start_time,
          end_time: slot.end_time,
          capacity: slot.capacity,
        }
      : null,
    queue_entry: queueEntry
      ? {
          id: queueEntry.id,
          queue_number: queueEntry.queue_number,
          status: queueEntry.status,
          queue_date: queueEntry.queue_date,
        }
      : null,
  };
}

function enrichQueueEntry(entry) {
  if (!entry) return null;
  const service = db.services.find((s) => s.id === entry.service_id);
  const student = db.users.find((u) => u.id === entry.user_id);
  const appointment = db.appointments.find((a) => a.id === entry.appointment_id);
  const slot = appointment ? db.slots.find((sl) => sl.id === appointment.slot_id) : null;

  return {
    ...entry,
    service_name: service ? service.name : null,
    student_name: student ? student.name : null,
    student_id: student ? student.student_id : null,
    booking_code: appointment ? appointment.booking_code : null,
    slot_time: slot ? `${slot.start_time} - ${slot.end_time}` : null,
  };
}

function getServicePrefix(serviceName) {
  if (!serviceName) return 'CL';
  if (SERVICE_PREFIXES[serviceName]) return SERVICE_PREFIXES[serviceName];
  const words = serviceName.trim().split(/\s+/);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return serviceName.slice(0, 2).toUpperCase();
}

/**
 * Creates a queue entry for an accepted appointment if one does not already exist.
 */
function createQueueEntryForAppointment(appointment) {
  const existing = db.queue_entries.find((q) => q.appointment_id === appointment.id);
  if (existing) {
    return existing;
  }

  const slot = db.slots.find((sl) => sl.id === appointment.slot_id);
  const service = db.services.find((s) => s.id === appointment.service_id);
  const queueDate = slot ? slot.date : getRelativeDate(0);

  const sameDayServiceCount = db.queue_entries.filter(
    (q) => q.queue_date === queueDate && q.service_id === appointment.service_id
  ).length;

  const sequenceNumber = sameDayServiceCount + 1;
  const prefix = getServicePrefix(service ? service.name : '');
  const queueNumber = `${prefix}-${String(sequenceNumber).padStart(3, '0')}`;
  const now = new Date().toISOString();

  const newEntry = {
    id: getNextId('queue_entries'),
    appointment_id: appointment.id,
    service_id: appointment.service_id,
    user_id: appointment.user_id,
    queue_number: queueNumber,
    sequence_number: sequenceNumber,
    queue_date: queueDate,
    status: 'waiting',
    called_at: null,
    served_at: null,
    completed_at: null,
    created_at: now,
    updated_at: now,
  };

  db.queue_entries.push(newEntry);
  return newEntry;
}

module.exports = {
  db,
  APPOINTMENT_STATUSES,
  ACTIVE_APPOINTMENT_STATUSES,
  QUEUE_STATUSES,
  ACTIVE_QUEUE_STATUSES,
  getRelativeDate,
  resetDatabase,
  getNextId,
  getSlotBookingCount,
  sanitizeUser,
  enrichSlot,
  enrichAppointment,
  enrichQueueEntry,
  createQueueEntryForAppointment,
};
