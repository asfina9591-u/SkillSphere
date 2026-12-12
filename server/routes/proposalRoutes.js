const express = require('express');
const router = express.Router();
const proposalController = require('../controllers/proposalController');
const { protect, authorize } = require('../middleware/authMiddleware');

router.post('/', protect, authorize('freelancer'), proposalController.submitProposal);
router.get('/my', protect, authorize('freelancer'), proposalController.getMyProposals);
router.get('/gig/:gigId', protect, authorize('client', 'admin'), proposalController.getGigProposals);
router.patch('/:id/negotiate', protect, proposalController.negotiateProposal);
router.patch('/:id/accept', protect, authorize('client'), proposalController.acceptProposal);
router.patch('/:id/reject', protect, authorize('client'), proposalController.rejectProposal);
router.patch('/:id/withdraw', protect, authorize('freelancer'), proposalController.withdrawProposal);

module.exports = router;
