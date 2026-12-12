
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { CreditCard, ShieldCheck, ArrowUpRight, RotateCcw } from 'lucide-react';
import api from '../../api/axios';
import { Badge, EmptyState, Spinner } from '../../components/common/UI';

const PaymentsPage = () => {
  const [searchParams] = useSearchParams();
  const { user } = useSelector((state) => state.auth);
  const queryClient = useQueryClient();

  const [fundForm, setFundForm] = useState({
    gigId: searchParams.get('gigId') || '',
    milestoneId: searchParams.get('milestoneId') || '',
    amount: searchParams.get('amount') || '',
  });
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    const g = searchParams.get('gigId');
    const m = searchParams.get('milestoneId');
    const a = searchParams.get('amount');

    if (g || m || a) {
      setFundForm({ gigId: g || '', milestoneId: m || '', amount: a || '' });
    }
  }, [searchParams]);

  const { data: payments = [], isLoading } = useQuery({
    queryKey: ['payment-history'],
    queryFn: async () => {
      const { data } = await api.get('/payments/history');
      return data.payments;
    },
  });

  const { data: myGigs = [] } = useQuery({
    queryKey: ['my-gigs-for-payment'],
    enabled: user?.role === 'client',
    queryFn: async () => {
      const { data } = await api.get('/gigs/my');
      return data.gigs.filter((g) => g.assignedFreelancer);
    },
  });

  const handleFundEscrow = async (e) => {
    e.preventDefault();
    setProcessing(true);

    try {
      const token = localStorage.getItem('skillsphere_token');

      console.log('TOKEN AT PAYMENT CLICK:', !!token);

      const { data } = await api.post(
        '/payments/create-order',
        {
          gigId: fundForm.gigId,
          milestoneId: fundForm.milestoneId || undefined,
          amount: Number(fundForm.amount),
        },
        {
          headers: {
            Authorization: token ? `Bearer ${token}` : '',
          },
        }
      );

      if (!window.Razorpay) {
        toast.error('Razorpay SDK not loaded. Check internet connection.');
        return;
      }

      const options = {
        key: data.razorpayKeyId,
        amount: data.order.amount,
        currency: data.order.currency,
        name: 'SkillSphere Escrow',
        description: 'Milestone Escrow Deposit',
        order_id: data.order.id,

        handler: async (response) => {
          try {
            await api.post('/payments/verify', {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });

            toast.success('Escrow payment verified & held securely!');
            queryClient.invalidateQueries({ queryKey: ['payment-history'] });
          } catch (err) {
            toast.error(
              err.response?.data?.message || 'Signature verification failed'
            );
          }
        },

        prefill: {
          name: user?.name,
          email: user?.email,
        },

        theme: { color: '#4f46e5' },
      };

      const rzp = new window.Razorpay(options);

      rzp.on('payment.failed', (resp) => {
        toast.error(resp.error?.description || 'Payment failed');
      });

      rzp.open();
    } catch (err) {
      toast.error(
        err.response?.data?.message || 'Could not initiate Razorpay order'
      );
    } finally {
      setProcessing(false);
    }
  };

  const handleRelease = async (paymentId) => {
    try {
      await api.post('/payments/release-milestone', { paymentId });
      toast.success('Milestone released & freelancer payout initiated!');
      queryClient.invalidateQueries({ queryKey: ['payment-history'] });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Release failed');
    }
  };

  const handleRefund = async (paymentId) => {
    try {
      await api.post('/payments/refund', {
        paymentId,
        reason: 'Client requested escrow refund',
      });

      toast.success('Refund processed');
      queryClient.invalidateQueries({ queryKey: ['payment-history'] });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Refund failed');
    }
  };

  if (isLoading) return <Spinner text="Loading payment ledger..." />;

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-slate-900">
        Escrow & Payment History
      </h1>

      {user?.role === 'client' && (
        <form onSubmit={handleFundEscrow} className="card space-y-4">
          <div className="flex items-center gap-2 text-base font-bold text-slate-900">
            <ShieldCheck className="h-5 w-5 text-indigo-600" />
            Fund Milestone in Razorpay Escrow
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <select
              required
              value={fundForm.gigId}
              onChange={(e) =>
                setFundForm({ ...fundForm, gigId: e.target.value })
              }
              className="input-field"
            >
              <option value="">Select Active Contract Gig</option>
              {myGigs.map((g) => (
                <option key={g._id} value={g._id}>
                  {g.title} ({g.assignedFreelancer?.name})
                </option>
              ))}
            </select>

            <input
              type="number"
              required
              min={1}
              placeholder="Amount (INR)"
              value={fundForm.amount}
              onChange={(e) =>
                setFundForm({ ...fundForm, amount: e.target.value })
              }
              className="input-field"
            />

            <button
              type="submit"
              disabled={processing}
              className="btn-primary"
            >
              <CreditCard className="h-4 w-4" />
              {processing ? 'Opening Razorpay...' : 'Pay into Escrow'}
            </button>
          </div>
        </form>
      )}

      {payments.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title="No transactions yet"
          description="Escrow deposits, milestone payouts, and refunds will appear here."
        />
      ) : (
        <div className="card overflow-x-auto !p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Gig</th>
                <th className="px-4 py-3">Parties</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Net Payout</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100">
              {payments.map((p) => (
                <tr key={p._id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {p.gig?.title || 'Contract'}
                    <div className="text-[11px] text-slate-400">
                      {p.razorpayOrderId}
                    </div>
                  </td>

                  <td className="px-4 py-3 text-xs text-slate-600">
                    {p.client?.name} → {p.freelancer?.name}
                  </td>

                  <td className="px-4 py-3 font-semibold">₹{p.amount}</td>

                  <td className="px-4 py-3 font-semibold text-emerald-700">
                    ₹{p.netAmount}
                  </td>

                  <td className="px-4 py-3">
                    <Badge
                      variant={
                        p.status === 'paid_out'
                          ? 'emerald'
                          : p.status === 'escrow_held'
                            ? 'indigo'
                            : p.status === 'refunded'
                              ? 'rose'
                              : 'amber'
                      }
                    >
                      {p.status}
                    </Badge>
                  </td>

                  <td className="px-4 py-3 text-right">
                    {p.status === 'escrow_held' &&
                      (user?.role === 'admin' ||
                        String(p.client?._id) === String(user?._id)) && (
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleRelease(p._id)}
                            className="btn-primary !py-1 !px-2.5 text-xs"
                          >
                            <ArrowUpRight className="h-3.5 w-3.5" />
                            Release
                          </button>

                          <button
                            type="button"
                            onClick={() => handleRefund(p._id)}
                            className="btn-secondary !py-1 !px-2.5 text-xs !text-rose-600"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Refund
                          </button>
                        </div>
                      )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default PaymentsPage;
