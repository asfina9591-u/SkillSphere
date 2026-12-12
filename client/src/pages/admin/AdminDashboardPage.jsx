import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import {
  ShieldCheck,
  Users,
  IndianRupee,
  CheckCircle2,
  AlertTriangle,
  Ban,
  BadgeCheck,
} from 'lucide-react';
import api from '../../api/axios';
import { Badge, Spinner } from '../../components/common/UI';

const TABS = [
  { id: 'overview', label: 'Analytics' },
  { id: 'users', label: 'Users & Verification' },
  { id: 'gigs', label: 'Gig Approvals' },
  { id: 'payments', label: 'Payments' },
  { id: 'fraud', label: 'Fraud Queue' },
  { id: 'logs', label: 'Audit Logs' },
];

const AdminDashboardPage = () => {
  const [tab, setTab] = useState('overview');
  const queryClient = useQueryClient();

  const { data: analyticsData, isLoading: analyticsLoading } = useQuery({
    queryKey: ['admin-analytics'],
    queryFn: async () => (await api.get('/admin/analytics')).data.analytics,
  });

  const { data: users = [] } = useQuery({
    queryKey: ['admin-users'],
    enabled: tab === 'users',
    queryFn: async () => (await api.get('/admin/users')).data.users,
  });

  const { data: pendingGigs = [] } = useQuery({
    queryKey: ['admin-pending-gigs'],
    enabled: tab === 'gigs',
    queryFn: async () => (await api.get('/admin/gigs/pending')).data.gigs,
  });

  const { data: payments = [] } = useQuery({
    queryKey: ['admin-payments'],
    enabled: tab === 'payments',
    queryFn: async () => (await api.get('/admin/payments')).data.payments,
  });

  const { data: flaggedReviews = [] } = useQuery({
    queryKey: ['admin-flagged-reviews'],
    enabled: tab === 'fraud',
    queryFn: async () => (await api.get('/admin/reviews/flagged')).data.reviews,
  });

  const { data: logs = [] } = useQuery({
    queryKey: ['admin-logs'],
    enabled: tab === 'logs',
    queryFn: async () => (await api.get('/admin/logs')).data.logs,
  });

  const handleSuspend = async (userId, suspend) => {
    try {
      await api.patch(`/admin/users/${userId}/suspend`, {
        suspend,
        reason: suspend ? 'Suspended by admin review' : '',
      });
      toast.success(suspend ? 'User suspended' : 'User reactivated');
      queryClient.invalidateQueries(['admin-users']);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed');
    }
  };

  const handleVerifyFreelancer = async (userId, status) => {
    try {
      await api.patch(`/admin/freelancers/${userId}/verify`, { status });
      toast.success(`Freelancer ${status}`);
      queryClient.invalidateQueries(['admin-users']);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Verification action failed');
    }
  };

  const handleApproveGig = async (gigId, decision) => {
    try {
      await api.patch(`/admin/gigs/${gigId}/approve`, { decision });
      toast.success(`Gig ${decision}`);
      queryClient.invalidateQueries(['admin-pending-gigs']);
      queryClient.invalidateQueries(['admin-analytics']);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Gig moderation failed');
    }
  };

  const handleModerateReview = async (reviewId, status) => {
    try {
      await api.patch(`/admin/reviews/${reviewId}/moderate`, { status });
      toast.success(`Review ${status}`);
      queryClient.invalidateQueries(['admin-flagged-reviews']);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Review moderation failed');
    }
  };

  if (analyticsLoading) return <Spinner text="Loading Admin Control Center..." />;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold text-slate-900">
            <ShieldCheck className="h-6 w-6 text-indigo-600" /> Admin Control Center
          </h1>
          <p className="text-sm text-slate-500">
            Manage users, verify freelancers, approve gigs, monitor payments, and fight fraud.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${tab === t.id
              ? 'bg-indigo-600 text-white'
              : 'bg-white text-slate-600 hover:bg-slate-100'
              }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && analyticsData && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="card">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-semibold uppercase">Platform Revenue</span>
                <IndianRupee className="h-4 w-4 text-emerald-600" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">
                ₹{analyticsData.platformRevenue}
              </p>
              <p className="text-xs text-slate-500">GMV: ₹{analyticsData.grossVolume}</p>
            </div>
            <div className="card">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-semibold uppercase">Active Freelancers</span>
                <Users className="h-4 w-4 text-indigo-600" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">
                {analyticsData.activeFreelancers}
              </p>
              <p className="text-xs text-slate-500">{analyticsData.totalClients} Clients</p>
            </div>
            <div className="card">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-semibold uppercase">Total Gigs</span>
                <CheckCircle2 className="h-4 w-4 text-indigo-600" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">
                {analyticsData.totalGigs}
              </p>
              <p className="text-xs text-slate-500">{analyticsData.completedGigs} Completed</p>
            </div>
            <div className="card">
              <div className="flex items-center justify-between text-slate-500">
                <span className="text-xs font-semibold uppercase">Job Success Rate</span>
                <AlertTriangle className="h-4 w-4 text-amber-500" />
              </div>
              <p className="mt-2 text-2xl font-extrabold text-slate-900">
                {analyticsData.jobSuccessRate}%
              </p>
              <p className="text-xs text-slate-500">Across resolved contracts</p>
            </div>
          </div>

          <div className="card">
            <h2 className="mb-4 text-base font-bold text-slate-900">Top Gig Categories</h2>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analyticsData.topCategories}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="category" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {tab === 'users' && (
        <div className="card overflow-x-auto !p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Verification</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u._id}>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{u.name}</p>
                    <p className="text-xs text-slate-500">{u.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant="indigo">{u.role}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    {u.role === 'freelancer' ? (
                      <Badge
                        variant={
                          u.freelancerMeta?.verificationBadge
                            ? 'emerald'
                            : u.freelancerMeta?.verificationStatus === 'pending'
                              ? 'amber'
                              : 'slate'
                        }
                      >
                        {u.freelancerMeta?.verificationStatus || 'unverified'}
                      </Badge>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={u.isSuspended ? 'rose' : 'emerald'}>
                      {u.isSuspended ? 'Suspended' : 'Active'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right space-x-2">
                    {u.role === 'freelancer' && !u.freelancerMeta?.verificationBadge && (
                      <button
                        type="button"
                        onClick={() => handleVerifyFreelancer(u._id, 'verified')}
                        className="btn-secondary !py-1 !px-2.5 text-xs !text-emerald-700"
                      >
                        <BadgeCheck className="h-3.5 w-3.5" /> Verify
                      </button>
                    )}
                    {u.role !== 'admin' && (
                      <button
                        type="button"
                        onClick={() => handleSuspend(u._id, !u.isSuspended)}
                        className="btn-secondary !py-1 !px-2.5 text-xs"
                      >
                        <Ban className="h-3.5 w-3.5" />
                        {u.isSuspended ? 'Reactivate' : 'Suspend'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'gigs' && (
        <div className="space-y-3">
          {pendingGigs.length === 0 ? (
            <div className="card text-sm text-slate-500">No gigs awaiting approval.</div>
          ) : (
            pendingGigs.map((g) => (
              <div key={g._id} className="card flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="font-bold text-slate-900">{g.title}</h3>
                  <p className="text-xs text-slate-500">
                    Client: {g.client?.name} • Budget: ₹{g.budget?.min} – ₹{g.budget?.max}
                  </p>
                  <p className="mt-1 text-sm text-slate-600">{g.description}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleApproveGig(g._id, 'approved')}
                    className="btn-primary !py-1.5 text-xs"
                  >
                    Approve Gig
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApproveGig(g._id, 'rejected')}
                    className="btn-secondary !py-1.5 text-xs !text-rose-600"
                  >
                    Reject
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'payments' && (
        <div className="card overflow-x-auto !p-0">
          <table className="w-full text-left text-sm">
            <thead className="border-b bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Gig</th>
                <th className="px-4 py-3">Client → Freelancer</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Platform Fee</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payments.map((p) => (
                <tr key={p._id}>
                  <td className="px-4 py-3 font-medium">{p.gig?.title}</td>
                  <td className="px-4 py-3 text-xs">
                    {p.client?.name} → {p.freelancer?.name}
                  </td>
                  <td className="px-4 py-3 font-semibold">₹{p.amount}</td>
                  <td className="px-4 py-3 text-emerald-700 font-semibold">
                    ₹{Number(p.platformFee ?? 0).toLocaleString('en-IN')}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant="indigo">{p.status}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'fraud' && (
        <div className="space-y-3">
          {flaggedReviews.length === 0 ? (
            <div className="card text-sm text-slate-500">No flagged reviews detected.</div>
          ) : (
            flaggedReviews.map((r) => (
              <div key={r._id} className="card flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge variant="rose">Fraud Score: {r.fraudScore}/100</Badge>
                    <span className="text-xs text-slate-500">
                      {r.reviewer?.name} → {r.reviewee?.name}
                    </span>
                    <span className="text-xs text-slate-500">
                      - Gig: {r.gig?.title || 'Legacy review'}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-700">{r.comment}</p>
                  <p className="mt-1 text-xs text-rose-600">{r.fraudFlags?.join(' • ')}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => handleModerateReview(r._id, 'approved')}
                    className="btn-secondary !py-1.5 text-xs"
                  >
                    Keep Review
                  </button>
                  <button
                    type="button"
                    onClick={() => handleModerateReview(r._id, 'removed')}
                    className="btn-secondary !py-1.5 text-xs !text-rose-600"
                  >
                    Remove Fake Review
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'logs' && (
        <div className="card space-y-2">
          {logs.map((l) => (
            <div key={l._id} className="flex items-center justify-between border-b pb-2 text-xs">
              <span>
                <strong>{l.admin?.name}</strong> executed <code>{l.action}</code> on{' '}
                {l.targetType}
              </span>
              <span className="text-slate-400">{new Date(l.createdAt).toLocaleString()}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default AdminDashboardPage;