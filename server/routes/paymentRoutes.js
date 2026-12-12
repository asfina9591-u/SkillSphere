
const express = require('express');
const router = express.Router();

const paymentController = require('../controllers/paymentController');
const { protect, authorize } = require('../middleware/authMiddleware');

// TEMPORARY DEBUG ROUTE
router.post(
    '/create-order',
    (req, res, next) => {
        console.log('PAYMENT ROUTE HIT');
        next();
    },
    protect,
    (req, res, next) => {
        console.log('PROTECT PASSED:', req.user?.role);
        next();
    },
    paymentController.createEscrowOrder
);

router.post('/verify', protect, authorize('client'), paymentController.verifyEscrowPayment);

router.post('/release-milestone', protect, authorize('client', 'admin'), paymentController.releaseMilestone);

router.post('/refund', protect, authorize('client', 'admin'), paymentController.refundPayment);

router.get('/history', protect, paymentController.getPaymentHistory);

router.post('/webhook', paymentController.handleWebhook);

module.exports = router;
