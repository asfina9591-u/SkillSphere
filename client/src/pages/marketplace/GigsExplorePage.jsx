import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import {
  Search,
  MapPin,
  Sparkles,
  TrendingUp,
  Briefcase,
  Plus,
  Clock,
} from 'lucide-react';
import api from '../../api/axios';
import { Badge, EmptyState, Spinner } from '../../components/common/UI';

const GigsExplorePage = () => {
  const { user } = useSelector((state) => state.auth);
  const [filters, setFilters] = useState({
    q: '',
    city: '',
    skills: '',
    experienceLevel: '',
    minBudget: '',
    maxBudget: '',
    remoteAllowed: '',
  });

  const { data: gigsData, isLoading } = useQuery({
    queryKey: ['search-gigs', filters],
    queryFn: async () => {
      const hasFilters = Object.values(filters).some(Boolean);
      const endpoint = hasFilters ? '/search/gigs' : '/gigs';
      const { data } = await api.get(endpoint, { params: filters });
      return data;
    },
  });

  const { data: trendingData } = useQuery({
    queryKey: ['trending-skills'],
    queryFn: async () => {
      const { data } = await api.get('/ai/trending-skills');
      return data.trendingSkills || [];
    },
  });

  const { data: aiRecsData } = useQuery({
    queryKey: ['ai-gig-recs', user?._id],
    enabled: user?.role === 'freelancer',
    queryFn: async () => {
      const { data } = await api.get('/ai/recommendations');
      return data.recommendations || [];
    },
  });

  const gigs = gigsData?.gigs || [];

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Hyperlocal Gig Marketplace</h1>
          <p className="mt-1 text-sm text-slate-500">
            Browse verified local and remote projects with milestone escrow protection.
          </p>
        </div>
        {user?.role === 'client' && (
          <Link to="/gigs/create" className="btn-primary">
            <Plus className="h-4 w-4" /> Post a Gig
          </Link>
        )}
      </div>

      {trendingData && trendingData.length > 0 && (
        <div className="card !py-4">
          <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-indigo-600">
            <TrendingUp className="h-4 w-4" /> Trending Local Skills
          </div>
          <div className="flex flex-wrap gap-2">
            {trendingData.map((item) => (
              <button
                key={item.skill}
                type="button"
                onClick={() => setFilters({ ...filters, skills: item.skill })}
                className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
              >
                {item.skill} • {item.demandCount} gigs (avg ₹{item.avgBudget})
              </button>
            ))}
          </div>
        </div>
      )}

      {user?.role === 'freelancer' && aiRecsData && aiRecsData.length > 0 && (
        <div className="rounded-2xl border border-indigo-200 bg-gradient-to-r from-indigo-50 to-white p-5">
          <div className="mb-3 flex items-center gap-2 text-sm font-bold text-indigo-900">
            <Sparkles className="h-4 w-4 text-indigo-600" /> AI Personalized Matches For You
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {aiRecsData.slice(0, 3).map(({ gig, matchScore, distanceKm }) => (
              <Link
                key={gig._id}
                to={`/gigs/${gig._id}`}
                className="rounded-xl border border-indigo-100 bg-white p-4 shadow-sm transition hover:border-indigo-400"
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="emerald">{matchScore}% AI Match</Badge>
                  {distanceKm !== null && (
                    <span className="text-xs text-slate-500">{distanceKm} km away</span>
                  )}
                </div>
                <h3 className="mt-2 font-bold text-slate-900 line-clamp-1">{gig.title}</h3>
                <p className="mt-1 text-xs font-semibold text-indigo-600">
                  ₹{gig.budget?.min} – ₹{gig.budget?.max}
                </p>
              </Link>
            ))}
          </div>
        </div>
      )}

      <div className="card grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
        <div className="relative lg:col-span-2">
          <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search gigs, titles, skills..."
            value={filters.q}
            onChange={(e) => setFilters({ ...filters, q: e.target.value })}
            className="input-field pl-9"
          />
        </div>
        <input
          type="text"
          placeholder="City"
          value={filters.city}
          onChange={(e) => setFilters({ ...filters, city: e.target.value })}
          className="input-field"
        />
        <input
          type="text"
          placeholder="Skill (e.g. React)"
          value={filters.skills}
          onChange={(e) => setFilters({ ...filters, skills: e.target.value })}
          className="input-field"
        />
        <select
          value={filters.experienceLevel}
          onChange={(e) => setFilters({ ...filters, experienceLevel: e.target.value })}
          className="input-field"
        >
          <option value="">Any Level</option>
          <option value="entry">Entry</option>
          <option value="intermediate">Intermediate</option>
          <option value="expert">Expert</option>
        </select>
        <input
          type="number"
          placeholder="Min Budget (₹)"
          value={filters.minBudget}
          onChange={(e) => setFilters({ ...filters, minBudget: e.target.value })}
          className="input-field"
        />
      </div>

      {isLoading ? (
        <Spinner text="Loading marketplace gigs..." />
      ) : gigs.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title="No gigs match your search"
          description="Try clearing filters or check back shortly for new client postings."
          action={
            Object.values(filters).some(Boolean) && (
              <button
                type="button"
                onClick={() =>
                  setFilters({
                    q: '',
                    city: '',
                    skills: '',
                    experienceLevel: '',
                    minBudget: '',
                    maxBudget: '',
                    remoteAllowed: '',
                  })
                }
                className="btn-secondary"
              >
                Reset Filters
              </button>
            )
          }
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {gigs.map((gig) => (
            <Link
              key={gig._id}
              to={`/gigs/${gig._id}`}
              className="card flex flex-col justify-between transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <Badge variant="indigo">{gig.category}</Badge>
                  <Badge variant="slate">{gig.experienceLevel}</Badge>
                </div>
                <h2 className="mt-3 text-lg font-bold text-slate-900">{gig.title}</h2>
                <p className="mt-1.5 line-clamp-2 text-sm text-slate-600">{gig.description}</p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {(gig.requiredSkills || []).slice(0, 5).map((s) => (
                    <Badge key={s} variant="slate">
                      {s}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" /> {gig.location?.city || 'Remote'}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" /> {gig.applicantsCount || 0} proposals
                  </span>
                </div>
                <span className="text-sm font-extrabold text-slate-900">
                  ₹{gig.budget?.min} – ₹{gig.budget?.max}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};

export default GigsExplorePage;
