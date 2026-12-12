import { Star, Loader2, X } from 'lucide-react';

export const Spinner = ({ text = 'Loading...' }) => (
  <div className="flex flex-col items-center justify-center py-12 text-slate-500">
    <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
    <p className="mt-2 text-sm font-medium">{text}</p>
  </div>
);

export const Badge = ({ children, variant = 'slate' }) => {
  const styles = {
    slate: 'bg-slate-100 text-slate-700',
    indigo: 'bg-indigo-50 text-indigo-700 border border-indigo-200',
    emerald: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
    amber: 'bg-amber-50 text-amber-700 border border-amber-200',
    rose: 'bg-rose-50 text-rose-700 border border-rose-200',
    sky: 'bg-sky-50 text-sky-700 border border-sky-200',
  };
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
        styles[variant] || styles.slate
      }`}
    >
      {children}
    </span>
  );
};

export const StarRating = ({ rating = 0, count }) => (
  <div className="inline-flex items-center gap-1 text-sm">
    <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
    <span className="font-semibold text-slate-800">{Number(rating).toFixed(1)}</span>
    {count !== undefined && <span className="text-slate-500">({count})</span>}
  </div>
);

export const EmptyState = ({ icon: Icon, title, description, action }) => (
  <div className="card flex flex-col items-center justify-center py-12 text-center">
    {Icon && (
      <div className="mb-3 rounded-full bg-indigo-50 p-3 text-indigo-600">
        <Icon className="h-6 w-6" />
      </div>
    )}
    <h3 className="text-base font-semibold text-slate-900">{title}</h3>
    {description && <p className="mt-1 max-w-md text-sm text-slate-500">{description}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const Modal = ({ open, onClose, title, children, maxWidth = 'max-w-lg' }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm">
      <div className={`w-full ${maxWidth} max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-xl`}>
        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="text-lg font-bold text-slate-900">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};
