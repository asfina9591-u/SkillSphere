import { NavLink, Outlet } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  User,
  Briefcase,
  FileText,
  Calendar,
  CreditCard,
  BarChart3,
  Scale,
  Bell,
  Shield,
  MessageSquare,
  CheckCircle2,
  AlertCircle,
  Lock,
} from 'lucide-react';
import { Badge } from '../common/UI';

const DashboardLayout = () => {
  const { user } = useSelector((state) => state.auth);

  const commonLinks = [
    { to: '/dashboard/profile', label: 'Profile & Settings', icon: User },
    { to: '/dashboard/security', label: 'Security & 2FA', icon: Lock },
    { to: '/chat', label: 'Messages', icon: MessageSquare },
    { to: '/dashboard/bookings', label: 'Schedule & Bookings', icon: Calendar },
    { to: '/dashboard/payments', label: 'Payments & Escrow', icon: CreditCard },
    { to: '/dashboard/disputes', label: 'Disputes', icon: Scale },
    { to: '/dashboard/notifications', label: 'Notifications', icon: Bell },
  ];

  const freelancerLinks = [
    { to: '/dashboard/analytics', label: 'Analytics', icon: BarChart3 },
    { to: '/dashboard/proposals', label: 'My Proposals & Contracts', icon: FileText },
  ];

  const clientLinks = [
    { to: '/dashboard/my-gigs', label: 'My Posted Gigs', icon: Briefcase },
    { to: '/gigs/create', label: 'Post a New Gig', icon: Briefcase },
  ];

  const adminLinks = [{ to: '/admin', label: 'Admin Control Center', icon: Shield }];

  const links = [
    ...(user?.role === 'freelancer' ? freelancerLinks : []),
    ...(user?.role === 'client' ? clientLinks : []),
    ...(user?.role === 'admin' ? adminLinks : []),
    ...commonLinks,
  ];

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:flex-row lg:px-8">
      <aside className="w-full shrink-0 lg:w-64">
        <div className="card space-y-4 !p-4">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-4">
            <img
              src={
                user?.avatar ||
                `https://ui-avatars.com/api/?name=${encodeURIComponent(user?.name || 'U')}&background=4f46e5&color=fff`
              }
              alt={user?.name}
              className="h-11 w-11 rounded-full object-cover"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-slate-900">{user?.name}</p>
              <div className="mt-0.5 flex items-center gap-1.5">
                <Badge variant="indigo">{user?.role}</Badge>
                {user?.isEmailVerified ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" title="Email Verified" />
                ) : (
                  <AlertCircle className="h-3.5 w-3.5 text-amber-500" title="Email Unverified" />
                )}
              </div>
            </div>
          </div>

          <nav className="space-y-1">
            {links.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                    isActive
                      ? 'bg-indigo-50 text-indigo-700'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>
      </aside>

      <main className="min-w-0 flex-1">
        <Outlet />
      </main>
    </div>
  );
};

export default DashboardLayout;
