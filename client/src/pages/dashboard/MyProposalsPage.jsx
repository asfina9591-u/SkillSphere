import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { FileText, TrendingUp } from 'lucide-react';
import api from '../../api/axios';
import { Badge, EmptyState, Modal, Spinner } from '../../components/common/UI';

const MyProposalsPage = () => {
  const queryClient = useQueryClient();
  const [negotiateTarget, setNegotiateTarget] = useState(null);
  const [counterForm, setCounterForm] = useState({ amount: '', message: '' });

  const { data: proposals = [], isLoading } = useQuery({
    queryKey: ['my-proposals'],
    queryFn: async () => {
      const { data } = await api.get('/proposals/my');
      return data.proposals;
    },
  });

  const handleWithdraw = async (id) => {
    try {
      await api.patch(`/proposals/${id}/withdraw`);
      toast.success('Proposal withdrawn');
      queryClient.invalidateQueries(['my-proposals']);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Withdraw failed');
    }
  };

  const handleCounter = async (e) => {
    e.preventDefault();
    try {
      await api.patch(`/proposals/${negotiateTarget._id}/negotiate`, {
        amount: Number(counterForm.amount),
        message: counterForm.message,
      });
      toast.success('Counter-offer sent');
      setNegotiateTarget(null);
      queryClient.invalidateQueries(['my-proposals']);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Counter-offer failed');
    }
  };

  if (isLoading) return <Spinner text="Loading your proposals..." />;

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-slate-900">My Proposals & Active Contracts</h1>

      {proposals.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No proposals submitted yet"
          description="Explore local gigs and submit your first bid."
          action={
            <Link to="/gigs" className="btn-primary">
              Browse Gigs
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {proposals.map((p) => (
            <div key={p._id} className="card space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <Link
                    to={`/gigs/${p.gig?._id}`}
                    className="text-base font-bold text-slate-900 hover:text-indigo-600"
                  >
                    {p.gig?.title}
                  </Link>
                  <p className="text-xs text-slate-500">
                    Client: {p.gig?.client?.name} • Bid: <strong>₹{p.bidAmount}</strong> •{' '}
                    {p.estimatedDays} days
                  </p>
                </div>
                <Badge
                  variant={
                    p.status === 'accepted'
                      ? 'emerald'
                      : p.status === 'rejected'
                        ? 'rose'
                        : 'amber'
                  }
                >
                  {p.status}
                </Badge>
              </div>

              <div className="flex flex-wrap gap-2">
                {p.status === 'accepted' && p.gig?._id && (
                  <Link
                    to={`/dashboard/progress/${p.gig._id}`}
                    className="btn-primary !py-1.5 text-xs"
                  >
                    <TrendingUp className="h-3.5 w-3.5" /> Open Progress Tracker
                  </Link>
                )}
                {['pending', 'negotiating'].includes(p.status) && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setNegotiateTarget(p);
                        setCounterForm({ amount: p.bidAmount, message: '' });
                      }}
                      className="btn-secondary !py-1.5 text-xs"
                    >
                      Counter-Offer
                    </button>
                    <button
                      type="button"
                      onClick={() => handleWithdraw(p._id)}
                      className="btn-secondary !py-1.5 text-xs !text-rose-600"
                    >
                      Withdraw
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(negotiateTarget)}
        onClose={() => setNegotiateTarget(null)}
        title="Send Counter-Offer"
      >
        <form onSubmit={handleCounter} className="space-y-4">
          <input
            type="number"
            required
            value={counterForm.amount}
            onChange={(e) => setCounterForm({ ...counterForm, amount: e.target.value })}
            placeholder="Amount (INR)"
            className="input-field"
          />
          <textarea
            rows={3}
            value={counterForm.message}
            onChange={(e) => setCounterForm({ ...counterForm, message: e.target.value })}
            placeholder="Message to client..."
            className="input-field"
          />
          <button type="submit" className="btn-primary w-full">
            Submit Counter-Offer
          </button>
        </form>
      </Modal>
    </div>
  );
};

export default MyProposalsPage;
