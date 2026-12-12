const express = require('express');
const router = express.Router();
const gigController = require('../controllers/gigController');
const { protect, authorize } = require('../middleware/authMiddleware');
const { upload } = require('../middleware/uploadMiddleware');
const completionController = require('../controllers/completionController');

router.get('/', gigController.listOpenGigs);
router.get('/my', protect, gigController.getMyGigs);
router.get('/:id', gigController.getGigById);

router.post('/', protect, authorize('client'), gigController.createGig);
router.put('/:id', protect, authorize('client', 'admin'), gigController.updateGig);
router.delete('/:id', protect, authorize('client', 'admin'), gigController.deleteGig);
router.post('/:id/invite', protect, authorize('client'), gigController.inviteFreelancer);
router.post(
  '/:id/documents',
  protect,
  authorize('client'),
  upload.array('documents', 5),
  gigController.uploadGigDocuments
);

router.post(
  '/:id/completion/request',
  protect,
  completionController.requestCompletion
);

router.post(
  '/:id/completion/approve',
  protect,
  completionController.approveCompletion
);

module.exports = router;