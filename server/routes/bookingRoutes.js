const express = require('express');
const router = express.Router();
const bookingController = require('../controllers/bookingController');
const { protect, authorize } = require('../middleware/authMiddleware');

router.get('/slots/:freelancerId', bookingController.getAvailableSlots);
router.get('/my', protect, bookingController.getMyBookings);
router.post('/', protect, authorize('client'), bookingController.createBooking);
router.post('/auto-schedule', protect, authorize('client'), bookingController.autoScheduleBooking);
router.patch('/:id/status', protect, bookingController.updateBookingStatus);

module.exports = router;
