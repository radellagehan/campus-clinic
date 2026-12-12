const express = require('express');
const { getDashboardSummary } = require('../controllers/dashboardController');
const { authenticate, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticate, authorize('admin'));

router.get('/', getDashboardSummary);
router.get('/summary', getDashboardSummary);

module.exports = router;
