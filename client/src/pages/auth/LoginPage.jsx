import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { GoogleLogin } from '@react-oauth/google';
import toast from 'react-hot-toast';
import { Lock, Mail, ShieldCheck } from 'lucide-react';
import api from '../../api/axios';
import { setCredentials, fetchCurrentUser } from '../../store/authSlice';

const hasGoogleClient =
  Boolean(import.meta.env.VITE_GOOGLE_CLIENT_ID) &&
  !import.meta.env.VITE_GOOGLE_CLIENT_ID.includes('your_google');

const LoginPage = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [tempToken, setTempToken] = useState(null);
  const [twoFACode, setTwoFACode] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const dispatch = useDispatch();
  const navigate = useNavigate();

  const completeLogin = async (data) => {
    dispatch(setCredentials({ token: data.token, user: data.user }));
    await dispatch(fetchCurrentUser());
    toast.success(`Welcome back, ${data.user.name}!`);
    navigate(data.user.role === 'admin' ? '/admin' : '/dashboard');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data } = await api.post('/auth/login', { email, password });
      if (data.requires2FA) {
        setTempToken(data.tempToken);
        toast('Enter your 6-digit 2FA code', { icon: '🔐' });
      } else {
        await completeLogin(data);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Login failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handle2FASubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { data } = await api.post('/auth/2fa/verify-login', {
        tempToken,
        code: twoFACode,
      });
      await completeLogin(data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Invalid 2FA code');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSuccess = async (credentialResponse) => {
    try {
      const { data } = await api.post('/auth/google', {
        idToken: credentialResponse.credential,
      });
      if (data.requires2FA) {
        setTempToken(data.tempToken);
      } else {
        await completeLogin(data);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Google sign-in failed');
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md items-center px-4 py-12">
      <div className="card w-full">
        <h1 className="text-2xl font-extrabold text-slate-900">Sign in to SkillSphere</h1>
        <p className="mt-1 text-sm text-slate-500">Access your hyperlocal freelance workspace.</p>

        {tempToken ? (
          <form onSubmit={handle2FASubmit} className="mt-6 space-y-4">
            <div className="rounded-lg bg-indigo-50 p-3 text-sm text-indigo-800">
              <div className="flex items-center gap-2 font-semibold">
                <ShieldCheck className="h-4 w-4" /> Two-Factor Authentication
              </div>
              <p className="mt-1 text-xs">Enter the 6-digit code from your authenticator app.</p>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">6-Digit Code</label>
              <input
                type="text"
                maxLength={6}
                required
                value={twoFACode}
                onChange={(e) => setTwoFACode(e.target.value)}
                placeholder="123456"
                className="input-field text-center text-lg tracking-widest"
              />
            </div>
            <button type="submit" disabled={submitting} className="btn-primary w-full">
              {submitting ? 'Verifying...' : 'Verify & Sign In'}
            </button>
          </form>
        ) : (
          <>
            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Email</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="input-field pl-9"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-sm font-medium text-slate-700">Password</label>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-semibold text-indigo-600 hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <Lock className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="input-field pl-9"
                  />
                </div>
              </div>

              <button type="submit" disabled={submitting} className="btn-primary w-full">
                {submitting ? 'Signing in...' : 'Sign In'}
              </button>
            </form>

            {hasGoogleClient && (
              <div className="mt-5">
                <div className="relative mb-4 flex items-center justify-center">
                  <span className="border-t border-slate-200 w-full" />
                  <span className="bg-white px-3 text-xs text-slate-400">OR</span>
                  <span className="border-t border-slate-200 w-full" />
                </div>
                <div className="flex justify-center">
                  <GoogleLogin
                    onSuccess={handleGoogleSuccess}
                    onError={() => toast.error('Google OAuth popup closed or failed')}
                  />
                </div>
              </div>
            )}
          </>
        )}

        <p className="mt-6 text-center text-sm text-slate-600">
          Don&apos;t have an account?{' '}
          <Link to="/register" className="font-semibold text-indigo-600 hover:underline">
            Create one
          </Link>
        </p>
      </div>
    </div>
  );
};

export default LoginPage;
