const express = require('express');
const router = express.Router();
const profileController = require('../controllers/profileController');
const { protect, optionalAuth, authorize } = require('../middleware/authMiddleware');
const { upload } = require('../middleware/uploadMiddleware');

router.get('/freelancers', profileController.listFreelancers);
router.get('/freelancers/:userId', optionalAuth, profileController.getFreelancerProfile);

router.put('/freelancer/me', protect, authorize('freelancer'), profileController.updateMyFreelancerProfile);
router.post(
  '/freelancer/portfolio',
  protect,
  authorize('freelancer'),
  upload.single('image'),
  profileController.addPortfolioItem
);
router.delete(
  '/freelancer/portfolio/:itemId',
  protect,
  authorize('freelancer'),
  profileController.deletePortfolioItem
);
router.post(
  '/freelancer/resume',
  protect,
  authorize('freelancer'),
  upload.single('resume'),
  profileController.uploadResume
);
router.post(
  '/freelancer/verification',
  protect,
  authorize('freelancer'),
  upload.array('documents', 5),
  profileController.requestVerification
);

router.get('/client/me', protect, authorize('client'), profileController.getMyClientProfile);
router.put('/client/me', protect, authorize('client'), profileController.updateMyClientProfile);

module.exports = router;
