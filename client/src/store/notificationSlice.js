import { createSlice } from '@reduxjs/toolkit';

const notificationSlice = createSlice({
  name: 'notifications',
  initialState: {
    items: [],
    unreadCount: 0,
  },
  reducers: {
    setNotifications(state, action) {
      state.items = action.payload.notifications || [];
      state.unreadCount = action.payload.unreadCount ?? state.items.filter((n) => !n.isRead).length;
    },
    prependNotification(state, action) {
      state.items = [action.payload, ...state.items].slice(0, 50);
      if (!action.payload.isRead) state.unreadCount += 1;
    },
    markNotificationRead(state, action) {
      const target = state.items.find((n) => n._id === action.payload);
      if (target && !target.isRead) {
        target.isRead = true;
        state.unreadCount = Math.max(0, state.unreadCount - 1);
      }
    },
    markAllRead(state) {
      state.items = state.items.map((n) => ({ ...n, isRead: true }));
      state.unreadCount = 0;
    },
  },
});

export const {
  setNotifications,
  prependNotification,
  markNotificationRead,
  markAllRead,
} = notificationSlice.actions;
export default notificationSlice.reducer;
