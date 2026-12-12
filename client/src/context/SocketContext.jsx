import { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { setOnlineUsers, setSocketConnected, setTypingUser } from '../store/socketSlice';
import { prependNotification } from '../store/notificationSlice';

const SocketContext = createContext(null);

export const SocketProvider = ({ children }) => {
  const { token, user } = useSelector((state) => state.auth);
  const dispatch = useDispatch();
  const [socket, setSocket] = useState(null);

  useEffect(() => {
    if (!token || !user) {
      if (socket) {
        socket.disconnect();
        setSocket(null);
      }
      dispatch(setSocketConnected(false));
      return;
    }

    const socketUrl = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';
    const newSocket = io(socketUrl, {
      auth: { token },
      transports: ['websocket', 'polling'],
    });

    newSocket.on('connect', () => {
      dispatch(setSocketConnected(true));
    });

    newSocket.on('disconnect', () => {
      dispatch(setSocketConnected(false));
    });

    newSocket.on('presence:online', (userIds) => {
      dispatch(setOnlineUsers(userIds));
    });

    newSocket.on('typing:start', ({ conversationId, userId }) => {
      dispatch(setTypingUser({ conversationId, userId, isTyping: true }));
    });

    newSocket.on('typing:stop', ({ conversationId, userId }) => {
      dispatch(setTypingUser({ conversationId, userId, isTyping: false }));
    });

    newSocket.on('notification:new', (notification) => {
      dispatch(prependNotification(notification));
      toast(notification.title || 'New notification', { icon: '🔔' });
    });

    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, user?._id]);

  return <SocketContext.Provider value={socket}>{children}</SocketContext.Provider>;
};

export const useSocket = () => useContext(SocketContext);
