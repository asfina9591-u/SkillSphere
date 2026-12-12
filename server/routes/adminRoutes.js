const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/authMiddleware');

router.use(protect, authorize('admin'));

router.get('/analytics', adminController.getPlatformAnalytics);
router.get('/users', adminController.getAllUsers);
router.patch('/users/:id/suspend', adminController.toggleSuspendUser);
router.patch('/freelancers/:userId/verify', adminController.verifyFreelancer);
router.get('/gigs/pending', adminController.getPendingGigs);
router.patch('/gigs/:id/approve', adminController.approveGig);
router.get('/payments', adminController.getAllPayments);
router.get('/reviews/flagged', adminController.getFlaggedReviews);
router.patch('/reviews/:id/moderate', adminController.moderateReview);
router.get('/logs', adminController.getAdminLogs);

module.exports = router;
