
import { useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { Toaster } from 'react-hot-toast';
import { fetchCurrentUser } from './store/authSlice';
import Navbar from './components/layout/Navbar';
import ProtectedRoute from './components/layout/ProtectedRoute';
import DashboardLayout from './components/layout/DashboardLayout';

import HomePage from './pages/HomePage';
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import VerifyEmailPage from './pages/auth/VerifyEmailPage';
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage';
import ResetPasswordPage from './pages/auth/ResetPasswordPage';
import TwoFactorPage from './pages/auth/TwoFactorPage';
import ProfileSettingsPage from './pages/dashboard/ProfileSettingsPage';
import FreelancersExplorePage from './pages/marketplace/FreelancersExplorePage';
import FreelancerPublicProfilePage from './pages/marketplace/FreelancerPublicProfilePage';
import GigsExplorePage from './pages/marketplace/GigsExplorePage';
import GigDetailPage from './pages/marketplace/GigDetailPage';
import CreateGigPage from './pages/marketplace/CreateGigPage';
import MyGigsPage from './pages/dashboard/MyGigsPage';
import MyProposalsPage from './pages/dashboard/MyProposalsPage';
import ChatPage from './pages/chat/ChatPage';
import NotificationsPage from './pages/dashboard/NotificationsPage';
import PaymentsPage from './pages/dashboard/PaymentsPage';
import FreelancerAnalyticsPage from './pages/dashboard/FreelancerAnalyticsPage';
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import BookingsPage from './pages/dashboard/BookingsPage';
import DisputesPage from './pages/dashboard/DisputesPage';
import ProgressTrackerPage from './pages/dashboard/ProgressTrackerPage';

const DashboardRedirect = () => {
  const { user } = useSelector((state) => state.auth);

  if (user?.role === 'admin') return <Navigate to="/admin" replace />;
  if (user?.role === 'freelancer') return <Navigate to="/dashboard/analytics" replace />;

  return <Navigate to="/dashboard/my-gigs" replace />;
};

function App() {
  const dispatch = useDispatch();
  const { token } = useSelector((state) => state.auth);

  useEffect(() => {
    if (token) {
      dispatch(fetchCurrentUser());
    }
  }, [dispatch, token]);

  return (
    <div className="min-h-screen bg-slate-50">
      <Toaster position="top-right" />
      <Navbar />

      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/verify-email/:token" element={<VerifyEmailPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password/:token" element={<ResetPasswordPage />} />

        <Route path="/freelancers" element={<FreelancersExplorePage />} />
        <Route path="/freelancers/:userId" element={<FreelancerPublicProfilePage />} />
        <Route path="/gigs" element={<GigsExplorePage />} />
        <Route path="/gigs/:id" element={<GigDetailPage />} />

        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<DashboardLayout />}>
            <Route index element={<DashboardRedirect />} />
            <Route path="profile" element={<ProfileSettingsPage />} />
            <Route path="security" element={<TwoFactorPage />} />
            <Route path="my-gigs" element={<MyGigsPage />} />
            <Route path="proposals" element={<MyProposalsPage />} />
            <Route path="bookings" element={<BookingsPage />} />
            <Route path="payments" element={<PaymentsPage />} />
            <Route path="disputes" element={<DisputesPage />} />
            <Route path="progress/:gigId" element={<ProgressTrackerPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="analytics" element={<FreelancerAnalyticsPage />} />
          </Route>

          <Route path="/chat" element={<ChatPage />} />
          <Route path="/gigs/create" element={<CreateGigPage />} />
        </Route>

        {/* Admin-only routes */}
        <Route element={<ProtectedRoute roles={['admin']} />}>
          <Route path="/admin" element={<AdminDashboardPage />} />
          <Route path="/admin/disputes" element={<DisputesPage />} />
        </Route>
      </Routes>
    </div>
  );
}

export default App;
