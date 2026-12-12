import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useSelector } from 'react-redux';
import {
  MapPin,
  BadgeCheck,
  Award,
  Briefcase,
  FileText,
  MessageSquare,
  Calendar,
  ExternalLink,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/axios';
import { Badge, Spinner, StarRating } from '../../components/common/UI';

const FreelancerPublicProfilePage = () => {
  const { userId } = useParams();
  const { user } = useSelector((state) => state.auth);
  const navigate = useNavigate();

  const { data, isLoading } = useQuery({
    queryKey: ['freelancer-profile', userId],
    queryFn: async () => {
      const { data: res } = await api.get(`/profiles/freelancers/${userId}`);
      return res.freelancer;
    },
  });

  const { data: reviewsData } = useQuery({
    queryKey: ['user-reviews', userId],
    queryFn: async () => {
      const { data: res } = await api.get(`/reviews/user/${userId}`);
      return res;
    },
  });

  const handleStartChat = async () => {
    if (!user) return navigate('/login');
    try {
      const { data: res } = await api.post('/chat/conversations', { participantId: userId });
      navigate(`/chat?conversationId=${res.conversation._id}`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Unable to start chat');
    }
  };

  if (isLoading) return <Spinner text="Loading profile..." />;
  if (!data) return <div className="p-8 text-center text-slate-500">Freelancer not found.</div>;

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="card flex flex-wrap items-start justify-between gap-6">
        <div className="flex items-start gap-4">
          <img
            src={
              data.user?.avatar ||
              `https://ui-avatars.com/api/?name=${encodeURIComponent(data.user?.name || 'F')}&background=4f46e5&color=fff`
            }
            alt={data.user?.name}
            className="h-20 w-20 rounded-2xl object-cover"
          />
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-extrabold text-slate-900">{data.user?.name}</h1>
              {data.verificationBadge && (
                <Badge variant="emerald">
                  <BadgeCheck className="h-3.5 w-3.5" /> Verified Pro
                </Badge>
              )}
            </div>
            <p className="text-sm font-semibold text-indigo-600">{data.title}</p>
            <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" /> {data.location?.city}, {data.location?.country}
              </span>
              <StarRating rating={data.averageRating} count={data.totalReviews} />
              <span>Reputation Score: {Math.round(data.reputationScore || 0)}/100</span>
              <span>{data.completedJobs || 0} completed jobs</span>
            </div>
          </div>
        </div>

        <div className="flex flex-col items-end gap-2">
          <div className="text-right">
            <span className="text-2xl font-extrabold text-slate-900">
              ₹{data.pricing?.hourlyRate || 0}
            </span>
            <span className="text-xs text-slate-500">/hr</span>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={handleStartChat} className="btn-secondary">
              <MessageSquare className="h-4 w-4" /> Message
            </button>
            <Link to={`/dashboard/bookings?freelancerId=${userId}`} className="btn-primary">
              <Calendar className="h-4 w-4" /> Book Slot
            </Link>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <div className="card">
            <h2 className="text-base font-bold text-slate-900">About</h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-600">
              {data.bio || 'No biography provided yet.'}
            </p>
          </div>

          <div className="card">
            <h2 className="mb-3 text-base font-bold text-slate-900">Portfolio</h2>
            {data.portfolio?.length ? (
              <div className="grid gap-4 sm:grid-cols-2">
                {data.portfolio.map((item) => (
                  <div key={item._id} className="rounded-xl border border-slate-200 p-4">
                    {item.imageUrl && (
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="mb-3 h-36 w-full rounded-lg object-cover"
                      />
                    )}
                    <h3 className="font-bold text-slate-900">{item.title}</h3>
                    <p className="mt-1 text-xs text-slate-600">{item.description}</p>
                    {item.projectUrl && (
                      <a
                        href={item.projectUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
                      >
                        View Project <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">No portfolio projects added yet.</p>
            )}
          </div>

          <div className="card">
            <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-slate-900">
              <Briefcase className="h-4 w-4 text-indigo-600" /> Work Experience
            </h2>
            {data.experience?.length ? (
              <div className="space-y-3">
                {data.experience.map((ex, i) => (
                  <div key={i} className="border-l-2 border-indigo-200 pl-3">
                    <p className="text-sm font-bold text-slate-900">{ex.role}</p>
                    <p className="text-xs font-medium text-indigo-600">
                      {ex.company} • {ex.startDate} – {ex.endDate}
                    </p>
                    {ex.description && (
                      <p className="mt-1 text-xs text-slate-600">{ex.description}</p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">No experience entries yet.</p>
            )}
          </div>

          <div className="card">
            <h2 className="mb-3 text-base font-bold text-slate-900">Verified Client Reviews</h2>
            {reviewsData?.reviews?.length ? (
              <div className="space-y-4">
                {reviewsData.reviews.map((rev) => (
                  <div key={rev._id} className="border-b border-slate-100 pb-3 last:border-none">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-slate-900">
                        {rev.reviewer?.name}
                      </span>
                      <StarRating rating={rev.rating} />
                    </div>
                    <p className="mt-1 text-sm text-slate-600">{rev.comment}</p>
                    {rev.isVerifiedWork && (
                      <span className="mt-1 inline-block text-[11px] font-semibold text-emerald-600">
                        ✓ Verified Contract Review
                      </span>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">No reviews yet.</p>
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="card">
            <h2 className="mb-3 text-base font-bold text-slate-900">Skills</h2>
            <div className="flex flex-wrap gap-2">
              {data.skills?.map((s, idx) => (
                <Badge key={idx} variant="indigo">
                  {s.name} • {s.level}
                </Badge>
              ))}
            </div>
          </div>

          <div className="card">
            <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-slate-900">
              <Award className="h-4 w-4 text-indigo-600" /> Certifications
            </h2>
            {data.certifications?.length ? (
              <ul className="space-y-2 text-sm">
                {data.certifications.map((c, idx) => (
                  <li key={idx}>
                    <p className="font-semibold text-slate-800">{c.name}</p>
                    <p className="text-xs text-slate-500">
                      {c.issuer} ({c.year})
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-500">None listed.</p>
            )}
          </div>

          {data.resume?.url && (
            <div className="card">
              <h2 className="mb-2 flex items-center gap-2 text-base font-bold text-slate-900">
                <FileText className="h-4 w-4 text-indigo-600" /> Resume
              </h2>
              <a
                href={data.resume.url}
                target="_blank"
                rel="noreferrer"
                className="btn-secondary w-full"
              >
                Download Resume
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default FreelancerPublicProfilePage;
