const express = require('express');
const {
  getAppointments,
  getAppointmentById,
  createAppointment,
  updateAppointmentStatus,
  acceptAppointment,
  rejectAppointment,
  rescheduleAppointment,
  cancelAppointment,
} = require('../controllers/appointmentController');
const { authenticate, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticate);

router.get('/', getAppointments);
router.get('/:id', getAppointmentById);
router.post('/', authorize('student', 'staff', 'admin'), createAppointment);

router.patch('/:id/status', authorize('staff', 'admin'), updateAppointmentStatus);
router.patch('/:id/accept', authorize('staff', 'admin'), acceptAppointment);
router.patch('/:id/reject', authorize('staff', 'admin'), rejectAppointment);
router.patch('/:id/reschedule', authorize('staff', 'admin'), rescheduleAppointment);
router.patch('/:id/cancel', authorize('student', 'staff', 'admin'), cancelAppointment);

module.exports = router;
