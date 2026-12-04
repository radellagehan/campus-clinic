const {
  db,
  APPOINTMENT_STATUSES,
  QUEUE_STATUSES,
  ACTIVE_QUEUE_STATUSES,
  getRelativeDate,
  getSlotBookingCount,
} = require('../config/database');

function countByKey(items, key, allowedValues) {
  const counts = {};
  for (const val of allowedValues) {
    counts[val] = 0;
  }
  for (const item of items) {
    if (Object.prototype.hasOwnProperty.call(counts, item[key])) {
      counts[item[key]] += 1;
    }
  }
  return counts;
}

/**
 * GET /api/dashboard (admin only)
 * Returns clinic-wide operational statistics and service utilization metrics.
 */
function getDashboardSummary(req, res) {
  const today = getRelativeDate(0);

  const usersByRole = countByKey(db.users, 'role', ['student', 'staff', 'admin']);
  const appointmentsByStatus = countByKey(db.appointments, 'status', APPOINTMENT_STATUSES);
  const queueByStatus = countByKey(db.queue_entries, 'status', QUEUE_STATUSES);

  const servicesBreakdown = db.services.map((service) => {
    const serviceSlots = db.slots.filter((sl) => sl.service_id === service.id);
    const totalCapacity = serviceSlots.reduce((sum, sl) => sum + sl.capacity, 0);
    const bookedCapacity = serviceSlots.reduce((sum, sl) => sum + getSlotBookingCount(sl.id), 0);
    const serviceAppointments = db.appointments.filter((apt) => apt.service_id === service.id);

    return {
      id: service.id,
      name: service.name,
      is_active: service.is_active,
      total_appointments: serviceAppointments.length,
      pending_appointments: serviceAppointments.filter((a) => a.status === 'pending').length,
      total_slots: serviceSlots.length,
      total_capacity: totalCapacity,
      booked_count: bookedCapacity,
      remaining_capacity: Math.max(0, totalCapacity - bookedCapacity),
    };
  });

  const todaySlots = db.slots.filter((sl) => sl.date === today && sl.is_active);
  const todayCapacity = todaySlots.reduce((sum, sl) => sum + sl.capacity, 0);
  const todayBooked = todaySlots.reduce((sum, sl) => sum + getSlotBookingCount(sl.id), 0);

  const todayAppointmentsCount = db.appointments.filter((apt) => {
    const slot = db.slots.find((sl) => sl.id === apt.slot_id);
    return slot && slot.date === today;
  }).length;

  const todayActiveQueueCount = db.queue_entries.filter(
    (q) => q.queue_date === today && ACTIVE_QUEUE_STATUSES.includes(q.status)
  ).length;

  return res.status(200).json({
    success: true,
    data: {
      totals: {
        users: db.users.length,
        users_by_role: usersByRole,
        services: db.services.length,
        active_services: db.services.filter((s) => s.is_active).length,
        slots: db.slots.length,
        appointments: db.appointments.length,
        queue_entries: db.queue_entries.length,
      },
      appointments_by_status: appointmentsByStatus,
      queue_by_status: queueByStatus,
      today_overview: {
        date: today,
        appointments_count: todayAppointmentsCount,
        active_queue_count: todayActiveQueueCount,
        total_slot_capacity: todayCapacity,
        booked_slot_capacity: todayBooked,
        remaining_slot_capacity: Math.max(0, todayCapacity - todayBooked),
      },
      services_breakdown: servicesBreakdown,
    },
  });
}

module.exports = {
  getDashboardSummary,
};
