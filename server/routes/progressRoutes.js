const express = require('express');
const router = express.Router();
const progressController = require('../controllers/progressController');
const { protect } = require('../middleware/authMiddleware');
const { upload } = require('../middleware/uploadMiddleware');

router.get('/gig/:gigId', protect, progressController.getGigProgress);
router.post('/gig/:gigId/tasks', protect, progressController.addTask);
router.patch('/gig/:gigId/tasks/:taskId', protect, progressController.toggleTask);
router.post(
  '/gig/:gigId/logs',
  protect,
  upload.array('files', 5),
  progressController.addProgressLog
);
router.post('/gig/:gigId/remind', protect, progressController.sendDeadlineReminder);

module.exports = router;
