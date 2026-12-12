const express = require('express');
const router = express.Router();
const chatController = require('../controllers/chatController');
const { protect } = require('../middleware/authMiddleware');
const { upload } = require('../middleware/uploadMiddleware');

router.get('/conversations', protect, chatController.getConversations);
router.post('/conversations', protect, chatController.getOrCreateConversation);
router.get('/conversations/:id/messages', protect, chatController.getMessages);
router.post(
  '/conversations/:id/messages',
  protect,
  upload.array('files', 5),
  chatController.sendMessage
);
router.patch('/conversations/:id/read', protect, chatController.markConversationRead);

module.exports = router;
