import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, XCircle } from 'lucide-react';
import api from '../../api/axios';
import { Spinner } from '../../components/common/UI';

const VerifyEmailPage = () => {
  const { token } = useParams();
  const [status, setStatus] = useState('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    const verify = async () => {
      try {
        const { data } = await api.get(`/auth/verify-email/${token}`);
        setStatus('success');
        setMessage(data.message);
      } catch (err) {
        setStatus('error');
        setMessage(err.response?.data?.message || 'Verification failed');
      }
    };
    verify();
  }, [token]);

  if (status === 'loading') return <Spinner text="Verifying your email..." />;

  return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      <div className="card">
        {status === 'success' ? (
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-500" />
        ) : (
          <XCircle className="mx-auto h-12 w-12 text-rose-500" />
        )}
        <h1 className="mt-4 text-xl font-bold text-slate-900">
          {status === 'success' ? 'Email Verified' : 'Verification Failed'}
        </h1>
        <p className="mt-2 text-sm text-slate-600">{message}</p>
        <Link to="/dashboard" className="btn-primary mt-6">
          Go to Dashboard
        </Link>
      </div>
    </div>
  );
};

export default VerifyEmailPage;
