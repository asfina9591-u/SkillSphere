
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import {
  MapPin,
  Sparkles,
  CheckCircle2,
  XCircle,
  MessageSquare,
  FileText,
  Send,
  TrendingUp,
} from 'lucide-react';
import api from '../../api/axios';
import { Badge, Modal, Spinner } from '../../components/common/UI';
import ReviewFormModal from '../../components/reviews/ReviewFormModal';

const GigDetailPage = () => {
  const { id } = useParams();
  const { user } = useSelector((state) => state.auth);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [proposalForm, setProposalForm] = useState({
    coverLetter: '',
    bidAmount: '',
    estimatedDays: 7,
  });
  const [negotiateTarget, setNegotiateTarget] = useState(null);
  const [counterForm, setCounterForm] = useState({ amount: '', message: '' });
  const [reviewOpen, setReviewOpen] = useState(false);

  const { data: gig, isLoading } = useQuery({
    queryKey: ['gig-detail', id],
    queryFn: async () => {
      const { data } = await api.get(`/gigs/${id}`);
      return data.gig;
    },
  });

  const isClientOwner =
    user && gig && String(gig.client?._id) === String(user._id);

  const isAssignedFreelancer =
    user &&
    gig &&
    String(gig.assignedFreelancer?._id) === String(user._id);

  const { data: proposals = [] } = useQuery({
    queryKey: ['gig-proposals', id],
    enabled: Boolean(isClientOwner),
    queryFn: async () => {
      const { data } = await api.get(`/proposals/gig/${id}`);
      return data.proposals;
    },
  });

  const { data: aiMatchesData } = useQuery({
    queryKey: ['gig-ai-matches', id],
    enabled: Boolean(isClientOwner),
    queryFn: async () => {
      const { data } = await api.get(`/ai/gigs/${id}/matches`);
      return data;
    },
  });

  const refreshGig = () => {
    queryClient.invalidateQueries({ queryKey: ['gig-detail', id] });
    queryClient.invalidateQueries({ queryKey: ['gig-proposals', id] });
  };

  const handleSubmitProposal = async (e) => {
    e.preventDefault();
    try {
      await api.post('/proposals', {
        gigId: id,
        coverLetter: proposalForm.coverLetter,
        bidAmount: Number(proposalForm.bidAmount),
        estimatedDays: Number(proposalForm.estimatedDays),
      });
      toast.success('Proposal submitted!');
      setProposalForm({ coverLetter: '', bidAmount: '', estimatedDays: 7 });
      refreshGig();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not submit proposal');
    }
  };

  const handleInvite = async (freelancerId) => {
    try {
      await api.post(`/gigs/${id}/invite`, { freelancerId });
      toast.success('Invitation sent to freelancer');
      refreshGig();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Invite failed');
    }
  };

  const handleProposalAction = async (proposalId, action) => {
    try {
      await api.patch(`/proposals/${proposalId}/${action}`);
      toast.success(`Proposal ${action}ed`);
      refreshGig();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed');
    }
  };

  const handleNegotiate = async (e) => {
    e.preventDefault();
    try {
      await api.patch(`/proposals/${negotiateTarget._id}/negotiate`, {
        amount: Number(counterForm.amount),
        message: counterForm.message,
      });
      toast.success('Counter-offer sent');
      setNegotiateTarget(null);
      queryClient.invalidateQueries({ queryKey: ['gig-proposals', id] });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Counter-offer failed');
    }
  };

  const handleMessageUser = async (participantId) => {
    try {
      const { data } = await api.post('/chat/conversations', {
        participantId,
        gigId: id,
      });
      navigate(`/chat?conversationId=${data.conversation._id}`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not open chat');
    }
  };

  // Freelancer requests project completion
  const handleRequestCompletion = async () => {
    try {
      await api.post(`/gigs/${id}/completion/request`, {
        message:
          'All project tasks have been completed. Please review the deliverables.',
      });

      toast.success('Completion request sent to the client!');
      refreshGig();
    } catch (err) {
      toast.error(
        err.response?.data?.message || 'Could not request completion'
      );
    }
  };

  // Client approves project completion
  const handleApproveCompletion = async () => {
    const confirmed = window.confirm(
      'Are you sure you want to approve project completion?'
    );

    if (!confirmed) return;

    try {
      await api.post(`/gigs/${id}/completion/approve`);

      toast.success('Project completion approved!');
      refreshGig();
    } catch (err) {
      toast.error(
        err.response?.data?.message || 'Could not approve completion'
      );
    }
  };

  if (isLoading) return <Spinner text="Loading gig..." />;

  if (!gig) {
    return (
      <div className="p-8 text-center text-slate-500">
        Gig not found.
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="card">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="indigo">{gig.category}</Badge>
              <Badge
                variant={gig.status === 'open' ? 'emerald' : 'amber'}
              >
                {gig.status}
              </Badge>
              <Badge variant="slate">{gig.approvalStatus}</Badge>
            </div>

            <h1 className="mt-3 text-2xl font-extrabold text-slate-900">
              {gig.title}
            </h1>

            <p className="mt-1 text-sm text-slate-500">
              Posted by <strong>{gig.client?.name}</strong> •{' '}
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" />
                {gig.location?.city || 'Remote'}
              </span>
            </p>
          </div>

          <div className="text-right">
            <p className="text-xs uppercase text-slate-400">
              Budget Range
            </p>
            <p className="text-2xl font-extrabold text-slate-900">
              ₹{gig.budget?.min} – ₹{gig.budget?.max}
            </p>

            {(isClientOwner || isAssignedFreelancer) &&
              gig.status === 'in_progress' && (
                <div className="mt-3 flex flex-wrap justify-end gap-2">
                  <Link
                    to={`/dashboard/progress/${gig._id}`}
                    className="btn-primary"
                  >
                    <TrendingUp className="h-4 w-4" />
                    Progress Tracker
                  </Link>

                  {isAssignedFreelancer &&
                    !gig.completionRequestedAt && (
                      <button
                        type="button"
                        onClick={handleRequestCompletion}
                        className="btn-primary"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        Request Completion
                      </button>
                    )}

                  {isAssignedFreelancer &&
                    gig.completionRequestedAt && (
                      <Badge variant="amber">
                        Waiting for client approval
                      </Badge>
                    )}

                  {isClientOwner && gig.completionRequestedAt && (
                    <button
                      type="button"
                      onClick={handleApproveCompletion}
                      className="btn-primary"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      Approve Completion
                    </button>
                  )}
                </div>
              )}

            {(isClientOwner || isAssignedFreelancer) &&
              gig.status === 'completed' && (
                <button
                  type="button"
                  onClick={() => setReviewOpen(true)}
                  className="btn-primary mt-3"
                >
                  Leave Verified Review
                </button>
              )}
          </div>
        </div>

        <p className="mt-5 whitespace-pre-line text-sm leading-relaxed text-slate-700">
          {gig.description}
        </p>

        <div className="mt-5 flex flex-wrap gap-2">
          {gig.requiredSkills?.map((skill) => (
            <Badge key={skill} variant="indigo">
              {skill}
            </Badge>
          ))}
        </div>

        {gig.documents?.length > 0 && (
          <div className="mt-5 border-t border-slate-100 pt-4">
            <h3 className="mb-2 text-sm font-bold text-slate-900">
              Attached Documents
            </h3>
            <div className="flex flex-wrap gap-2">
              {gig.documents.map((doc, idx) => (
                <a
                  key={idx}
                  href={doc.url}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-secondary !py-1.5 text-xs"
                >
                  <FileText className="h-3.5 w-3.5" />
                  {doc.name}
                </a>
              ))}
            </div>
          </div>
        )}

        {gig.milestones?.length > 0 && (
          <div className="mt-5 border-t border-slate-100 pt-4">
            <h3 className="mb-3 text-sm font-bold text-slate-900">
              Project Milestones
            </h3>

            <div className="space-y-2">
              {gig.milestones.map((m) => (
                <div
                  key={m._id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3 text-sm"
                >
                  <div>
                    <p className="font-semibold text-slate-900">
                      {m.title}
                    </p>
                    {m.description && (
                      <p className="text-xs text-slate-500">
                        {m.description}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <Badge variant="slate">{m.status}</Badge>
                    <span className="font-bold text-slate-900">
                      ₹{m.amount}
                    </span>

                    {isClientOwner &&
                      gig.assignedFreelancer &&
                      m.status === 'pending' && (
                        <Link
                          to={`/dashboard/payments?gigId=${gig._id}&milestoneId=${m._id}&amount=${m.amount}`}
                          className="btn-primary !py-1 !px-3 text-xs"
                        >
                          Fund Escrow
                        </Link>
                      )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Freelancer Proposal Submission */}
      {user?.role === 'freelancer' && gig.status === 'open' && (
        <form
          onSubmit={handleSubmitProposal}
          className="card space-y-4"
        >
          <h2 className="text-lg font-bold text-slate-900">
            Submit Your Proposal
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Your Bid Amount (INR)
              </label>
              <input
                type="number"
                required
                min={1}
                value={proposalForm.bidAmount}
                onChange={(e) =>
                  setProposalForm({
                    ...proposalForm,
                    bidAmount: e.target.value,
                  })
                }
                placeholder={`e.g. ${gig.budget?.min}`}
                className="input-field"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Estimated Completion (Days)
              </label>
              <input
                type="number"
                required
                min={1}
                value={proposalForm.estimatedDays}
                onChange={(e) =>
                  setProposalForm({
                    ...proposalForm,
                    estimatedDays: e.target.value,
                  })
                }
                className="input-field"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Cover Letter & Approach
            </label>
            <textarea
              rows={4}
              required
              value={proposalForm.coverLetter}
              onChange={(e) =>
                setProposalForm({
                  ...proposalForm,
                  coverLetter: e.target.value,
                })
              }
              placeholder="Explain why you're the best local fit for this project..."
              className="input-field"
            />
          </div>

          <button type="submit" className="btn-primary">
            <Send className="h-4 w-4" />
            Submit Proposal
          </button>
        </form>
      )}

      {/* Client Proposals & AI Recommendations */}
      {isClientOwner && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="card space-y-4">
            <h2 className="text-lg font-bold text-slate-900">
              Proposals ({proposals.length})
            </h2>

            {proposals.length === 0 ? (
              <p className="text-sm text-slate-500">
                No proposals submitted yet.
              </p>
            ) : (
              proposals.map((p) => (
                <div
                  key={p._id}
                  className="rounded-xl border border-slate-200 p-4 space-y-3"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <Link
                        to={`/freelancers/${p.freelancer?._id}`}
                        className="font-bold text-indigo-600 hover:underline"
                      >
                        {p.freelancer?.name}
                      </Link>
                      <p className="text-xs text-slate-500">
                        Bid: <strong>₹{p.bidAmount}</strong> •{' '}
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

                  <p className="text-sm text-slate-600">
                    {p.coverLetter}
                  </p>

                  {['pending', 'negotiating'].includes(p.status) && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleProposalAction(p._id, 'accept')
                        }
                        className="btn-primary !py-1.5 text-xs"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Accept
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setNegotiateTarget(p);
                          setCounterForm({
                            amount: p.bidAmount,
                            message: '',
                          });
                        }}
                        className="btn-secondary !py-1.5 text-xs"
                      >
                        Negotiate
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          handleProposalAction(p._id, 'reject')
                        }
                        className="btn-secondary !py-1.5 text-xs !text-rose-600"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Reject
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          handleMessageUser(p.freelancer?._id)
                        }
                        className="btn-secondary !py-1.5 text-xs"
                      >
                        <MessageSquare className="h-3.5 w-3.5" />
                        Chat
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          <div className="card space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
                <Sparkles className="h-5 w-5 text-indigo-600" />
                AI Matched Freelancers
              </h2>

              {aiMatchesData?.aiEngine && (
                <Badge variant="indigo">
                  {aiMatchesData.aiEngine}
                </Badge>
              )}
            </div>

            {(aiMatchesData?.matches || []).map((m) => (
              <div
                key={m.freelancer._id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3"
              >
                <div>
                  <Link
                    to={`/freelancers/${m.freelancer.user?._id}`}
                    className="font-bold text-slate-900 hover:text-indigo-600"
                  >
                    {m.freelancer.user?.name}
                  </Link>

                  <p className="text-xs text-slate-500">
                    {m.freelancer.title} •{' '}
                    {m.freelancer.location?.city}
                  </p>

                  <div className="mt-1 flex gap-2 text-[11px] font-semibold text-indigo-600">
                    <span>{m.matchScore}% Match</span>
                    <span>
                      • Skill {m.breakdown.skillSimilarity}%
                    </span>
                    {m.breakdown.distanceKm !== null && (
                      <span>
                        • {m.breakdown.distanceKm} km
                      </span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    handleInvite(m.freelancer.user?._id)
                  }
                  className="btn-secondary !py-1.5 text-xs"
                >
                  Invite
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <Modal
        open={Boolean(negotiateTarget)}
        onClose={() => setNegotiateTarget(null)}
        title="Negotiate Proposal Price"
      >
        <form onSubmit={handleNegotiate} className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Counter-Offer Amount (INR)
            </label>
            <input
              type="number"
              required
              min={1}
              value={counterForm.amount}
              onChange={(e) =>
                setCounterForm({
                  ...counterForm,
                  amount: e.target.value,
                })
              }
              className="input-field"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Message
            </label>
            <textarea
              rows={3}
              value={counterForm.message}
              onChange={(e) =>
                setCounterForm({
                  ...counterForm,
                  message: e.target.value,
                })
              }
              placeholder="Explain your revised budget or milestone scope..."
              className="input-field"
            />
          </div>

          <button type="submit" className="btn-primary w-full">
            Send Counter-Offer
          </button>
        </form>
      </Modal>

      <ReviewFormModal
        open={reviewOpen}
        onClose={() => setReviewOpen(false)}
        gigId={id}
        revieweeId={
          isClientOwner
            ? gig.assignedFreelancer?._id
            : gig.client?._id
        }
        onSubmitted={() => refreshGig()}
      />
    </div>
  );
};

export default GigDetailPage;
