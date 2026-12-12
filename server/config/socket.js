const { Server } = require('socket.io');
const { verifyToken } = require('../utils/tokens');

let ioInstance = null;
const onlineUsers = new Map(); // userId -> Set<socketId>

const initSocket = (httpServer) => {
  const io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_URL || 'http://localhost:5173',
      credentials: true,
    },
  });

  io.use((socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        socket.handshake.headers?.authorization?.replace('Bearer ', '');
      if (!token) {
        return next(new Error('Authentication token required'));
      }
      const decoded = verifyToken(token);
      if (decoded.twoFactorPending) {
        return next(new Error('2FA verification pending'));
      }
      socket.userId = String(decoded.id);
      socket.userRole = decoded.role;
      next();
    } catch {
      next(new Error('Invalid socket authentication token'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.userId;
    socket.join(`user:${userId}`);

    if (!onlineUsers.has(userId)) {
      onlineUsers.set(userId, new Set());
    }
    onlineUsers.get(userId).add(socket.id);
    io.emit('presence:online', Array.from(onlineUsers.keys()));

    socket.on('conversation:join', (conversationId) => {
      if (conversationId) socket.join(`conv:${conversationId}`);
    });

    socket.on('conversation:leave', (conversationId) => {
      if (conversationId) socket.leave(`conv:${conversationId}`);
    });

    socket.on('typing:start', ({ conversationId }) => {
      if (conversationId) {
        socket.to(`conv:${conversationId}`).emit('typing:start', {
          conversationId,
          userId,
        });
      }
    });

    socket.on('typing:stop', ({ conversationId }) => {
      if (conversationId) {
        socket.to(`conv:${conversationId}`).emit('typing:stop', {
          conversationId,
          userId,
        });
      }
    });

    socket.on('call:signal', ({ targetUserId, signal, conversationId, callType }) => {
      if (targetUserId) {
        io.to(`user:${targetUserId}`).emit('call:signal', {
          fromUserId: userId,
          conversationId,
          signal,
          callType,
        });
      }
    });

    socket.on('disconnect', () => {
      const sockets = onlineUsers.get(userId);
      if (sockets) {
        sockets.delete(socket.id);
        if (sockets.size === 0) {
          onlineUsers.delete(userId);
        }
      }
      io.emit('presence:online', Array.from(onlineUsers.keys()));
    });
  });

  ioInstance = io;
  return io;
};

const getIO = () => ioInstance;

const emitToUser = (userId, event, payload) => {
  if (ioInstance && userId) {
    ioInstance.to(`user:${String(userId)}`).emit(event, payload);
  }
};

const emitToConversation = (conversationId, event, payload) => {
  if (ioInstance && conversationId) {
    ioInstance.to(`conv:${String(conversationId)}`).emit(event, payload);
  }
};

module.exports = {
  initSocket,
  getIO,
  emitToUser,
  emitToConversation,
};
