import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { Scale, Upload, Send, ShieldAlert } from 'lucide-react';
import api from '../../api/axios';
import { Badge, EmptyState, Spinner } from '../../components/common/UI';

const DisputesPage = () => {
  const { user } = useSelector((state) => state.auth);
  const queryClient = useQueryClient();

  const [form, setForm] = useState({
    gigId: '',
    category: 'payment',
    reason: '',
    description: '',
  });
  const [selectedId, setSelectedId] = useState(null);
  const [msgText, setMsgText] = useState('');
  const [adminResolution, setAdminResolution] = useState({
    decision: 'resolved_split',
    splitPercentage: 50,
    resolutionNotes: '',
  });

  const { data: disputes = [], isLoading } = useQuery({
    queryKey: ['my-disputes'],
    queryFn: async () => (await api.get('/disputes/my')).data.disputes,
  });

  const { data: myGigs = [] } = useQuery({
    queryKey: ['dispute-eligible-gigs'],
    enabled: user?.role !== 'admin',
    queryFn: async () => (await api.get('/gigs/my')).data.gigs,
  });

  const { data: activeDispute } = useQuery({
    queryKey: ['dispute-detail', selectedId],
    enabled: Boolean(selectedId),
    queryFn: async () => (await api.get(`/disputes/${selectedId}`)).data.dispute,
  });

  const handleRaiseDispute = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/disputes', form);
      toast.success('Dispute filed for mediation');
      setForm({ gigId: '', category: 'payment', reason: '', description: '' });
      setSelectedId(data.dispute._id);
      queryClient.invalidateQueries(['my-disputes']);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to file dispute');
    }
  };

  const handleUploadEvidence = async (e) => {
    const files = e.target.files;
    if (!files?.length || !selectedId) return;
    const fd = new FormData();
    for (const f of files) fd.append('evidence', f);
    try {
      await api.post(`/disputes/${selectedId}/evidence`, fd);
      toast.success('Evidence uploaded');
      queryClient.invalidateQueries(['dispute-detail', selectedId]);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Evidence upload failed');
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!msgText.trim() || !selectedId) return;
    try {
      await api.post(`/disputes/${selectedId}/messages`, { text: msgText });
      setMsgText('');
      queryClient.invalidateQueries(['dispute-detail', selectedId]);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not send message');
    }
  };

  const handleAdminResolve = async (e) => {
    e.preventDefault();
    try {
      await api.patch(`/disputes/${selectedId}/resolve`, adminResolution);
      toast.success('Dispute resolved');
      queryClient.invalidateQueries(['my-disputes']);
      queryClient.invalidateQueries(['dispute-detail', selectedId]);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Resolution failed');
    }
  };

  if (isLoading) return <Spinner text="Loading disputes..." />;

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-slate-900">Dispute Resolution Center</h1>

      {user?.role !== 'admin' && (
        <form onSubmit={handleRaiseDispute} className="card space-y-4">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <ShieldAlert className="h-5 w-5 text-rose-500" /> Raise a Contract Dispute
          </h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <select
              required
              value={form.gigId}
              onChange={(e) => setForm({ ...form, gigId: e.target.value })}
              className="input-field"
            >
              <option value="">Select Gig</option>
              {myGigs
                .filter((g) => g.assignedFreelancer)
                .map((g) => (
                  <option key={g._id} value={g._id}>
                    {g.title}
                  </option>
                ))}
            </select>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="input-field"
            >
              <option value="payment">Payment / Escrow</option>
              <option value="quality">Deliverable Quality</option>
              <option value="deadline">Missed Deadline</option>
              <option value="scope">Scope Creep</option>
              <option value="other">Other</option>
            </select>
            <input
              type="text"
              required
              placeholder="Short reason"
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              className="input-field"
            />
          </div>
          <textarea
            rows={2}
            required
            placeholder="Describe the issue clearly for admin mediation..."
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="input-field"
          />
          <button type="submit" className="btn-primary">
            Submit Dispute
          </button>
        </form>
      )}

      {disputes.length === 0 ? (
        <EmptyState
          icon={Scale}
          title="No active disputes"
          description="All your contracts are running smoothly."
        />
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-2">
            {disputes.map((d) => (
              <button
                key={d._id}
                type="button"
                onClick={() => setSelectedId(d._id)}
                className={`card w-full text-left !p-4 transition ${
                  selectedId === d._id ? 'border-indigo-500 ring-2 ring-indigo-500/20' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-bold text-slate-900">
                    {d.gig?.title}
                  </span>
                  <Badge variant={d.status.startsWith('resolved') ? 'emerald' : 'rose'}>
                    {d.status}
                  </Badge>
                </div>
                <p className="mt-1 truncate text-xs text-slate-500">{d.reason}</p>
              </button>
            ))}
          </div>

          <div className="lg:col-span-2">
            {activeDispute ? (
              <div className="card space-y-4">
                <div className="flex items-center justify-between border-b pb-3">
                  <div>
                    <h3 className="font-bold text-slate-900">{activeDispute.reason}</h3>
                    <p className="text-xs text-slate-500">
                      {activeDispute.gig?.title} • Raised by {activeDispute.raisedBy?.name}
                    </p>
                  </div>
                  <Badge variant="indigo">{activeDispute.status}</Badge>
                </div>

                <p className="text-sm text-slate-700">{activeDispute.description}</p>

                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-bold uppercase text-slate-500">Evidence</span>
                    <label className="btn-secondary cursor-pointer !py-1 text-xs">
                      <Upload className="h-3.5 w-3.5" /> Upload Evidence
                      <input type="file" multiple onChange={handleUploadEvidence} className="hidden" />
                    </label>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {activeDispute.evidence?.map((ev, i) => (
                      <a
                        key={i}
                        href={ev.url}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg border px-2.5 py-1 text-xs text-indigo-600 hover:underline"
                      >
                        📎 {ev.name}
                      </a>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 rounded-xl bg-slate-50 p-3 max-h-60 overflow-y-auto">
                  {activeDispute.messages?.map((m, i) => (
                    <div key={i} className="rounded-lg bg-white p-2.5 text-sm shadow-sm">
                      <span className="text-xs font-bold text-indigo-600">
                        {m.sender?.name || m.role} ({m.role})
                      </span>
                      <p className="mt-0.5 text-slate-700">{m.text}</p>
                    </div>
                  ))}
                </div>

                <form onSubmit={handleSendMessage} className="flex gap-2">
                  <input
                    type="text"
                    value={msgText}
                    onChange={(e) => setMsgText(e.target.value)}
                    placeholder="Add mediation message..."
                    className="input-field flex-1"
                  />
                  <button type="submit" className="btn-primary">
                    <Send className="h-4 w-4" />
                  </button>
                </form>

                {user?.role === 'admin' && !activeDispute.status.startsWith('resolved') && (
                  <form
                    onSubmit={handleAdminResolve}
                    className="space-y-3 border-t border-slate-200 pt-4"
                  >
                    <h4 className="text-sm font-bold text-slate-900">Admin Mediation Decision</h4>
                    <div className="grid gap-2 sm:grid-cols-3">
                      <select
                        value={adminResolution.decision}
                        onChange={(e) =>
                          setAdminResolution({ ...adminResolution, decision: e.target.value })
                        }
                        className="input-field"
                      >
                        <option value="resolved_refund">Full Refund to Client</option>
                        <option value="resolved_release">Full Release to Freelancer</option>
                        <option value="resolved_split">Split Escrow</option>
                      </select>
                      {adminResolution.decision === 'resolved_split' && (
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={adminResolution.splitPercentage}
                          onChange={(e) =>
                            setAdminResolution({
                              ...adminResolution,
                              splitPercentage: Number(e.target.value),
                            })
                          }
                          placeholder="% to Freelancer"
                          className="input-field"
                        />
                      )}
                      <input
                        type="text"
                        placeholder="Resolution notes"
                        value={adminResolution.resolutionNotes}
                        onChange={(e) =>
                          setAdminResolution({
                            ...adminResolution,
                            resolutionNotes: e.target.value,
                          })
                        }
                        className="input-field"
                      />
                    </div>
                    <button type="submit" className="btn-primary">
                      Apply Final Resolution
                    </button>
                  </form>
                )}
              </div>
            ) : (
              <div className="card text-center text-sm text-slate-500">
                Select a dispute to view evidence and mediation thread.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default DisputesPage;
