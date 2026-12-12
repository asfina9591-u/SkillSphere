const express = require('express');
const router = express.Router();
const disputeController = require('../controllers/disputeController');
const { protect, authorize } = require('../middleware/authMiddleware');
const { upload } = require('../middleware/uploadMiddleware');

router.post('/', protect, disputeController.raiseDispute);
router.get('/my', protect, disputeController.getMyDisputes);
router.get('/all', protect, authorize('admin'), disputeController.getMyDisputes);
router.get('/:id', protect, disputeController.getDisputeById);
router.post('/:id/evidence', protect, upload.array('evidence', 5), disputeController.uploadEvidence);
router.post('/:id/messages', protect, disputeController.postMediationMessage);
router.patch('/:id/resolve', protect, authorize('admin'), disputeController.resolveDispute);

module.exports = router;
