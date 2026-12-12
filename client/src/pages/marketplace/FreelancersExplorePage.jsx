import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { MapPin, BadgeCheck, Search } from 'lucide-react';
import api from '../../api/axios';
import { Badge, EmptyState, Spinner, StarRating } from '../../components/common/UI';

const FreelancersExplorePage = () => {
  const [filters, setFilters] = useState({
    q: '',
    city: '',
    skill: '',
    minRating: '',
    maxRate: '',
  });

  const { data, isLoading } = useQuery({
    queryKey: ['search-freelancers', filters],
    queryFn: async () => {
      const hasFilter = Object.values(filters).some(Boolean);
      const endpoint = hasFilter ? '/search/freelancers' : '/profiles/freelancers';
      const { data: res } = await api.get(endpoint, { params: filters });
      return res;
    },
  });

  const freelancers = data?.freelancers || [];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-slate-900">Hyperlocal Verified Talent</h1>
        <p className="mt-1 text-sm text-slate-500">
          Discover top-rated freelancers near you by skill, rate, and experience.
        </p>
      </div>

      <div className="card mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative">
          <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search keyword..."
            value={filters.q}
            onChange={(e) => setFilters({ ...filters, q: e.target.value })}
            className="input-field pl-9"
          />
        </div>
        <input
          type="text"
          placeholder="City (e.g. Bengaluru)"
          value={filters.city}
          onChange={(e) => setFilters({ ...filters, city: e.target.value })}
          className="input-field"
        />
        <input
          type="text"
          placeholder="Skill (e.g. React)"
          value={filters.skill}
          onChange={(e) => setFilters({ ...filters, skill: e.target.value })}
          className="input-field"
        />
        <select
          value={filters.minRating}
          onChange={(e) => setFilters({ ...filters, minRating: e.target.value })}
          className="input-field"
        >
          <option value="">Any Rating</option>
          <option value="4.5">4.5+ Stars</option>
          <option value="4">4.0+ Stars</option>
          <option value="3">3.0+ Stars</option>
        </select>
        <input
          type="number"
          placeholder="Max INR/hr"
          value={filters.maxRate}
          onChange={(e) => setFilters({ ...filters, maxRate: e.target.value })}
          className="input-field"
        />
      </div>

      {isLoading ? (
        <Spinner text="Finding local talent..." />
      ) : freelancers.length === 0 ? (
        <EmptyState
          title="No freelancers matched your filters"
          description="Try broadening your city, skill, or hourly rate criteria."
        />
      ) : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {freelancers.map((f) => (
            <Link
              key={f._id}
              to={`/freelancers/${f.user?._id}`}
              className="card flex flex-col justify-between transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <img
                      src={
                        f.user?.avatar ||
                        `https://ui-avatars.com/api/?name=${encodeURIComponent(f.user?.name || 'F')}&background=4f46e5&color=fff`
                      }
                      alt={f.user?.name}
                      className="h-12 w-12 rounded-full object-cover"
                    />
                    <div>
                      <div className="flex items-center gap-1.5">
                        <h3 className="font-bold text-slate-900">{f.user?.name}</h3>
                        {f.verificationBadge && (
                          <BadgeCheck className="h-4 w-4 text-emerald-500" title="Verified" />
                        )}
                      </div>
                      <p className="text-xs font-medium text-indigo-600">{f.title}</p>
                    </div>
                  </div>
                  <StarRating rating={f.averageRating} count={f.totalReviews} />
                </div>

                <p className="mt-3 line-clamp-2 text-sm text-slate-600">{f.bio || 'No bio yet.'}</p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {(f.skills || []).slice(0, 4).map((s, idx) => (
                    <Badge key={idx} variant="slate">
                      {s.name}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" /> {f.location?.city || 'Remote'}
                </span>
                <span className="font-bold text-slate-900">₹{f.pricing?.hourlyRate || 0}/hr</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
};

export default FreelancersExplorePage;
