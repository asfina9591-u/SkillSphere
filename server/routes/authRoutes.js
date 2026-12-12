const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const { upload } = require('../middleware/uploadMiddleware');

router.post('/register', authController.register);
router.post('/login', authController.login);
router.post('/google', authController.googleLogin);
router.get('/verify-email/:token', authController.verifyEmail);
router.post('/resend-verification', protect, authController.resendVerification);
router.post('/forgot-password', authController.forgotPassword);
router.post('/reset-password/:token', authController.resetPassword);

router.post('/2fa/setup', protect, authController.setup2FA);
router.post('/2fa/enable', protect, authController.enable2FA);
router.post('/2fa/verify-login', authController.verify2FALogin);
router.post('/2fa/disable', protect, authController.disable2FA);

router.get('/me', protect, authController.getMe);
router.put('/me/avatar', protect, upload.single('avatar'), authController.updateAvatar);

module.exports = router;
