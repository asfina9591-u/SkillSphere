import { Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  Sparkles,
  MapPin,
  ShieldCheck,
  CreditCard,
  MessageSquare,
  TrendingUp,
  ArrowRight,
} from 'lucide-react';

const features = [
  {
    icon: Sparkles,
    title: 'Hugging Face AI Job Matching',
    desc: 'Semantic skill embeddings match gigs to hyperlocal specialists by skill similarity, rating, and proximity.',
  },
  {
    icon: MapPin,
    title: 'Hyperlocal Discovery',
    desc: 'Filter verified talent and nearby projects using geospatial distance, skills, pricing, and experience.',
  },
  {
    icon: CreditCard,
    title: 'Razorpay Milestone Escrow',
    desc: 'Fund milestones securely in escrow, release on deliverable approval, and track transparent payouts.',
  },
  {
    icon: MessageSquare,
    title: 'Real-Time Collaboration',
    desc: 'Instant Socket.IO messaging, file sharing, typing indicators, read receipts, and progress logs.',
  },
  {
    icon: ShieldCheck,
    title: 'Smart Reputation & Fraud Guard',
    desc: 'Weighted reviews tied to verified completed contracts with automated fake-review fraud scoring.',
  },
  {
    icon: TrendingUp,
    title: 'Live Analytics & Scheduling',
    desc: 'Track profile views, monthly earnings, availability slots, and automated booking consultations.',
  },
];

const HomePage = () => {
  const { user } = useSelector((state) => state.auth);

  return (
    <div>
      <section className="relative overflow-hidden bg-gradient-to-br from-indigo-950 via-indigo-900 to-slate-900 py-20 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/20 px-3.5 py-1 text-xs font-semibold text-indigo-200">
              <Sparkles className="h-3.5 w-3.5" /> Intelligent Hyperlocal Freelance Ecosystem
            </span>
            <h1 className="mt-5 text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
              Hire verified local talent, powered by AI matching.
            </h1>
            <p className="mt-5 text-lg text-indigo-100/90">
              Connect with skilled freelancers in your city, collaborate in real time, protect every
              milestone with Razorpay escrow, and track project progress end to end.
            </p>
            <div className="mt-8 flex flex-wrap gap-4">
              <Link to="/gigs" className="btn-primary !bg-white !text-indigo-950 hover:!bg-indigo-50">
                Explore Marketplace <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to={user ? '/dashboard' : '/register'}
                className="inline-flex items-center gap-2 rounded-lg border border-indigo-300/40 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                {user ? 'Go to Dashboard' : 'Join SkillSphere Free'}
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mb-10 text-center">
          <h2 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
            Built for Modern Hyperlocal Freelancing
          </h2>
          <p className="mt-2 text-slate-600">
            Every workflow from AI matching to escrow payouts and dispute mediation in one unified platform.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="card transition hover:-translate-y-0.5 hover:shadow-md">
              <div className="mb-4 inline-flex rounded-xl bg-indigo-50 p-3 text-indigo-600">
                <Icon className="h-6 w-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

export default HomePage;
