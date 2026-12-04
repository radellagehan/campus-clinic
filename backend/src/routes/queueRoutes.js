const express = require('express');
const {
  getQueue,
  getQueueEntryById,
  enqueueAppointment,
  updateQueueStatus,
  callNextInQueue,
} = require('../controllers/queueController');
const { authenticate, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/', getQueue);
router.post('/call-next', authenticate, authorize('staff', 'admin'), callNextInQueue);
router.get('/:id', authenticate, getQueueEntryById);
router.post('/', authenticate, authorize('staff', 'admin'), enqueueAppointment);
router.patch('/:id/status', authenticate, authorize('staff', 'admin'), updateQueueStatus);

module.exports = router;
