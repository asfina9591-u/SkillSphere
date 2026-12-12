import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Plus, Briefcase } from 'lucide-react';
import api from '../../api/axios';
import { Badge, EmptyState, Spinner } from '../../components/common/UI';

const MyGigsPage = () => {
  const { data: gigs = [], isLoading } = useQuery({
    queryKey: ['my-gigs'],
    queryFn: async () => {
      const { data } = await api.get('/gigs/my');
      return data.gigs;
    },
  });

  if (isLoading) return <Spinner text="Loading your gigs..." />;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-slate-900">My Posted Gigs</h1>
        <Link to="/gigs/create" className="btn-primary">
          <Plus className="h-4 w-4" /> Post New Gig
        </Link>
      </div>

      {gigs.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title="No gigs posted yet"
          description="Create your first gig to receive AI-matched local talent."
          action={
            <Link to="/gigs/create" className="btn-primary">
              Create Gig
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {gigs.map((gig) => (
            <div key={gig._id} className="card flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <Link
                    to={`/gigs/${gig._id}`}
                    className="text-base font-bold text-slate-900 hover:text-indigo-600"
                  >
                    {gig.title}
                  </Link>
                  <Badge variant={gig.status === 'open' ? 'emerald' : 'amber'}>{gig.status}</Badge>
                  <Badge variant="slate">{gig.approvalStatus}</Badge>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Budget: ₹{gig.budget?.min} – ₹{gig.budget?.max} • {gig.applicantsCount || 0}{' '}
                  proposals
                </p>
              </div>
              <div className="flex gap-2">
                {gig.status === 'in_progress' && (
                  <Link to={`/dashboard/progress/${gig._id}`} className="btn-secondary !py-1.5 text-xs">
                    Progress Tracker
                  </Link>
                )}
                <Link to={`/gigs/${gig._id}`} className="btn-primary !py-1.5 text-xs">
                  Manage
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default MyGigsPage;
