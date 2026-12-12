const { Conversation, Message } = require('../models/Message');
const Notification = require('../models/Notification');
const { uploadFileToCloud } = require('../middleware/uploadMiddleware');
const { emitToConversation, emitToUser } = require('../config/socket');

exports.getConversations = async (req, res, next) => {
  try {
    const conversations = await Conversation.find({ participants: req.user._id })
      .populate('participants', 'name email avatar role')
      .populate('gig', 'title status')
      .sort({ lastMessageAt: -1 });

    res.json({ success: true, conversations });
  } catch (err) {
    next(err);
  }
};

exports.getOrCreateConversation = async (req, res, next) => {
  try {
    const { participantId, gigId } = req.body;
    if (!participantId) {
      return res.status(400).json({ success: false, message: 'participantId is required' });
    }
    if (String(participantId) === String(req.user._id)) {
      return res.status(400).json({ success: false, message: 'Cannot chat with yourself' });
    }

    const query = {
      participants: { $all: [req.user._id, participantId] },
      ...(gigId ? { gig: gigId } : {}),
    };

    let conversation = await Conversation.findOne(query)
      .populate('participants', 'name email avatar role')
      .populate('gig', 'title status');

    if (!conversation) {
      conversation = await Conversation.create({
        participants: [req.user._id, participantId],
        gig: gigId || null,
      });
      conversation = await Conversation.findById(conversation._id)
        .populate('participants', 'name email avatar role')
        .populate('gig', 'title status');
    }

    res.json({ success: true, conversation });
  } catch (err) {
    next(err);
  }
};

exports.getMessages = async (req, res, next) => {
  try {
    const conversation = await Conversation.findById(req.params.id);
    if (!conversation) {
      return res.status(404).json({ success: false, message: 'Conversation not found' });
    }
    if (!conversation.participants.some((p) => String(p) === String(req.user._id))) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const messages = await Message.find({ conversation: conversation._id })
      .populate('sender', 'name avatar')
      .sort({ createdAt: 1 })
      .limit(200);

    res.json({ success: true, messages });
  } catch (err) {
    next(err);
  }
};

exports.sendMessage = async (req, res, next) => {
  try {
    const conversation = await Conversation.findById(req.params.id);
    if (!conversation) {
      return res.status(404).json({ success: false, message: 'Conversation not found' });
    }
    if (!conversation.participants.some((p) => String(p) === String(req.user._id))) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    const receiverId = conversation.participants.find(
      (p) => String(p) !== String(req.user._id)
    );

    const attachments = [];
    if (req.files && req.files.length > 0) {
      for (const file of req.files) {
        const uploaded = await uploadFileToCloud(file, 'skillsphere/chat');
        attachments.push({
          name: uploaded.name,
          url: uploaded.url,
          mimeType: uploaded.mimeType,
          size: uploaded.size,
        });
      }
    }

    const text = (req.body.text || '').trim();
    if (!text && attachments.length === 0) {
      return res.status(400).json({ success: false, message: 'Message text or file is required' });
    }

    const message = await Message.create({
      conversation: conversation._id,
      sender: req.user._id,
      receiver: receiverId,
      text,
      attachments,
      messageType: attachments.length > 0 && !text ? 'file' : 'text',
      readBy: [req.user._id],
    });

    const populated = await Message.findById(message._id).populate('sender', 'name avatar');

    conversation.lastMessage = text || `Sent ${attachments.length} attachment(s)`;
    conversation.lastMessageAt = new Date();
    const currentUnread = conversation.unreadCounts.get(String(receiverId)) || 0;
    conversation.unreadCounts.set(String(receiverId), currentUnread + 1);
    await conversation.save();

    emitToConversation(conversation._id, 'message:new', populated);
    emitToUser(receiverId, 'message:new', populated);

    await Notification.notify({
      userId: receiverId,
      type: 'new_message',
      title: `New message from ${req.user.name}`,
      message: conversation.lastMessage.slice(0, 80),
      link: `/chat?conversationId=${conversation._id}`,
    });

    res.status(201).json({ success: true, message: populated });
  } catch (err) {
    next(err);
  }
};

exports.markConversationRead = async (req, res, next) => {
  try {
    const conversation = await Conversation.findById(req.params.id);
    if (!conversation) {
      return res.status(404).json({ success: false, message: 'Conversation not found' });
    }
    if (!conversation.participants.some((p) => String(p) === String(req.user._id))) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }

    await Message.updateMany(
      {
        conversation: conversation._id,
        receiver: req.user._id,
        readBy: { $ne: req.user._id },
      },
      { $addToSet: { readBy: req.user._id } }
    );

    conversation.unreadCounts.set(String(req.user._id), 0);
    await conversation.save();

    emitToConversation(conversation._id, 'message:read', {
      conversationId: conversation._id,
      readerId: req.user._id,
    });

    res.json({ success: true, message: 'Marked as read' });
  } catch (err) {
    next(err);
  }
};
