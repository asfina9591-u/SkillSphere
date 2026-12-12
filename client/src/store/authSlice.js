import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../api/axios';

export const fetchCurrentUser = createAsyncThunk('auth/fetchMe', async (_, { rejectWithValue }) => {
  try {
    const { data } = await api.get('/auth/me');
    return data;
  } catch (err) {
    return rejectWithValue(err.response?.data?.message || 'Failed to load session');
  }
});

const initialToken = localStorage.getItem('skillsphere_token');

const authSlice = createSlice({
  name: 'auth',
  initialState: {
    token: initialToken,
    user: null,
    profile: null,
    loading: Boolean(initialToken),
    error: null,
  },
  reducers: {
    setCredentials(state, action) {
      const { token, user, profile } = action.payload;
      if (token) {
        state.token = token;
        localStorage.setItem('skillsphere_token', token);
      }
      if (user) state.user = user;
      if (profile !== undefined) state.profile = profile;
      state.loading = false;
      state.error = null;
    },
    updateUser(state, action) {
      state.user = { ...state.user, ...action.payload };
    },
    updateProfile(state, action) {
      state.profile = action.payload;
    },
    logout(state) {
      state.token = null;
      state.user = null;
      state.profile = null;
      state.loading = false;
      localStorage.removeItem('skillsphere_token');
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchCurrentUser.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchCurrentUser.fulfilled, (state, action) => {
        state.user = action.payload.user;
        state.profile = action.payload.profile;
        state.loading = false;
      })
      .addCase(fetchCurrentUser.rejected, (state) => {
        state.token = null;
        state.user = null;
        state.profile = null;
        state.loading = false;
        localStorage.removeItem('skillsphere_token');
      });
  },
});

export const { setCredentials, updateUser, updateProfile, logout } = authSlice.actions;
export default authSlice.reducer;
