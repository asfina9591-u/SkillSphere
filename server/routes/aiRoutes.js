const express = require('express');
const router = express.Router();
const aiController = require('../controllers/aiController');
const { protect, authorize } = require('../middleware/authMiddleware');

router.get('/gigs/:gigId/matches', protect, authorize('client', 'admin'), aiController.matchFreelancersForGig);
router.get('/recommendations', protect, authorize('freelancer'), aiController.recommendGigsForFreelancer);
router.get('/trending-skills', aiController.getTrendingSkills);

module.exports = router;
