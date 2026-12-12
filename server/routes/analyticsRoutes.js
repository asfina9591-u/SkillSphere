const express = require('express');
const router = express.Router();
const analyticsController = require('../controllers/analyticsController');
const { protect, authorize } = require('../middleware/authMiddleware');

router.get('/freelancer', protect, authorize('freelancer'), analyticsController.getFreelancerAnalytics);

module.exports = router;
