import { useQuery } from '@tanstack/react-query';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { Eye, Briefcase, IndianRupee, Award } from 'lucide-react';
import api from '../../api/axios';
import { Spinner } from '../../components/common/UI';

const FreelancerAnalyticsPage = () => {
  const { data: analytics, isLoading } = useQuery({
    queryKey: ['freelancer-analytics'],
    queryFn: async () => (await api.get('/analytics/freelancer')).data.analytics,
  });

  if (isLoading) return <Spinner text="Loading your analytics..." />;
  if (!analytics) return null;

  const feedbackChartData = [
    { metric: 'Quality', score: analytics.clientFeedback.subRatingAverages.quality },
    { metric: 'Communication', score: analytics.clientFeedback.subRatingAverages.communication },
    { metric: 'Timeliness', score: analytics.clientFeedback.subRatingAverages.timeliness },
    { metric: 'Professionalism', score: analytics.clientFeedback.subRatingAverages.professionalism },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-slate-900">Freelancer Performance Analytics</h1>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase">Profile Views</span>
            <Eye className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">{analytics.profileViews}</p>
        </div>

        <div className="card">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase">Gig Applications</span>
            <Briefcase className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">
            {analytics.applications.total}
          </p>
          <p className="text-xs text-slate-500">
            {analytics.applications.conversionRate}% win rate
          </p>
        </div>

        <div className="card">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase">Total Earnings</span>
            <IndianRupee className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">
            ₹{analytics.earnings.totalEarnings}
          </p>
          <p className="text-xs text-slate-500">
            ₹{analytics.earnings.escrowHeld} in escrow
          </p>
        </div>

        <div className="card">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-semibold uppercase">Reputation Score</span>
            <Award className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">
            {analytics.clientFeedback.reputationScore}/100
          </p>
          <p className="text-xs text-slate-500">
            {analytics.clientFeedback.averageRating}★ ({analytics.clientFeedback.totalReviews} reviews)
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card">
          <h2 className="mb-4 text-base font-bold text-slate-900">Monthly Revenue (INR)</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={analytics.monthlyRevenue}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                <YAxis />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#4f46e5"
                  fill="#e0e7ff"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <h2 className="mb-4 text-base font-bold text-slate-900">Client Feedback Breakdown</h2>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={feedbackChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="metric" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 5]} />
                <Tooltip />
                <Bar dataKey="score" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FreelancerAnalyticsPage;
