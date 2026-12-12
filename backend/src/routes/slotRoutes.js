const express = require('express');
const {
  getAllSlots,
  getSlotById,
  createSlot,
  updateSlot,
  deleteSlot,
} = require('../controllers/slotController');
const { authenticate, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/', getAllSlots);
router.get('/:id', getSlotById);
router.post('/', authenticate, authorize('admin'), createSlot);
router.put('/:id', authenticate, authorize('admin'), updateSlot);
router.delete('/:id', authenticate, authorize('admin'), deleteSlot);

module.exports = router;
