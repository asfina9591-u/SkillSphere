import { createSlice } from '@reduxjs/toolkit';

const socketSlice = createSlice({
  name: 'socket',
  initialState: {
    connected: false,
    onlineUserIds: [],
    typingByConversation: {}, // conversationId -> [userId]
  },
  reducers: {
    setSocketConnected(state, action) {
      state.connected = action.payload;
    },
    setOnlineUsers(state, action) {
      state.onlineUserIds = action.payload;
    },
    setTypingUser(state, action) {
      const { conversationId, userId, isTyping } = action.payload;
      const list = state.typingByConversation[conversationId] || [];
      if (isTyping && !list.includes(userId)) {
        state.typingByConversation[conversationId] = [...list, userId];
      } else if (!isTyping) {
        state.typingByConversation[conversationId] = list.filter((id) => id !== userId);
      }
    },
  },
});

export const { setSocketConnected, setOnlineUsers, setTypingUser } = socketSlice.actions;
export default socketSlice.reducer;
