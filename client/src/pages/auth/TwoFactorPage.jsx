import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { ShieldCheck, Mail } from 'lucide-react';
import api from '../../api/axios';
import { updateUser } from '../../store/authSlice';
import { Badge } from '../../components/common/UI';

const TwoFactorPage = () => {
  const { user } = useSelector((state) => state.auth);
  const dispatch = useDispatch();
  const [setupData, setSetupData] = useState(null);
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSetup = async () => {
    setLoading(true);
    try {
      const { data } = await api.post('/auth/2fa/setup');
      setSetupData(data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not initialize 2FA');
    } finally {
      setLoading(false);
    }
  };

  const handleEnable = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/auth/2fa/enable', { code });
      dispatch(updateUser({ twoFactorEnabled: true }));
      setSetupData(null);
      setCode('');
      toast.success('2FA enabled on your account');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Invalid code');
    } finally {
      setLoading(false);
    }
  };

  const handleDisable = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/auth/2fa/disable', { code });
      dispatch(updateUser({ twoFactorEnabled: false }));
      setCode('');
      toast.success('2FA disabled');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Invalid code');
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    try {
      const { data } = await api.post('/auth/resend-verification');
      toast.success(data.message);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to send verification email');
    }
  };

  return (
    <div className="space-y-6">
      <div className="card">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Mail className="h-5 w-5 text-indigo-600" />
            <div>
              <h2 className="text-base font-bold text-slate-900">Email Verification</h2>
              <p className="text-sm text-slate-500">{user?.email}</p>
            </div>
          </div>
          {user?.isEmailVerified ? (
            <Badge variant="emerald">Verified</Badge>
          ) : (
            <button type="button" onClick={handleResendVerification} className="btn-secondary">
              Resend Verification Link
            </button>
          )}
        </div>
      </div>

      <div className="card">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-5 w-5 text-indigo-600" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Two-Factor Authentication (TOTP)
              </h2>
              <p className="text-sm text-slate-500">
                Protect your account with Google Authenticator or Authy.
              </p>
            </div>
          </div>
          <Badge variant={user?.twoFactorEnabled ? 'emerald' : 'amber'}>
            {user?.twoFactorEnabled ? 'Enabled' : 'Disabled'}
          </Badge>
        </div>

        {!user?.twoFactorEnabled && !setupData && (
          <button
            type="button"
            onClick={handleSetup}
            disabled={loading}
            className="btn-primary mt-5"
          >
            Set Up 2FA Authenticator
          </button>
        )}

        {setupData && (
          <div className="mt-6 space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <p className="text-sm font-medium text-slate-700">
              1. Scan this QR code in your authenticator app (or enter secret:{' '}
              <code className="rounded bg-white px-1.5 py-0.5 text-xs font-bold">
                {setupData.secret}
              </code>
              )
            </p>
            <img
              src={setupData.qrCodeDataUrl}
              alt="2FA QR Code"
              className="h-44 w-44 rounded-lg border bg-white p-2"
            />
            <form onSubmit={handleEnable} className="flex max-w-xs gap-2">
              <input
                type="text"
                maxLength={6}
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="6-digit code"
                className="input-field"
              />
              <button type="submit" disabled={loading} className="btn-primary shrink-0">
                Activate
              </button>
            </form>
          </div>
        )}

        {user?.twoFactorEnabled && (
          <form onSubmit={handleDisable} className="mt-6 flex max-w-sm items-center gap-2">
            <input
              type="text"
              maxLength={6}
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Enter 2FA code to disable"
              className="input-field"
            />
            <button
              type="submit"
              disabled={loading}
              className="btn-secondary shrink-0 !border-rose-300 !text-rose-600"
            >
              Disable 2FA
            </button>
          </form>
        )}
      </div>
    </div>
  );
};

export default TwoFactorPage;
