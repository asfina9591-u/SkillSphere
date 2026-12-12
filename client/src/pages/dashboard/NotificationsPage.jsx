import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/axios';
import {
  markAllRead as markAllAction,
  markNotificationRead,
  setNotifications,
} from '../../store/notificationSlice';
import { Badge, EmptyState, Spinner } from '../../components/common/UI';

const NotificationsPage = () => {
  const dispatch = useDispatch();
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['my-notifications'],
    queryFn: async () => {
      const { data: res } = await api.get('/notifications');
      return res;
    },
  });

  useEffect(() => {
    if (data) {
      dispatch(setNotifications(data));
    }
  }, [data, dispatch]);

  const handleMarkRead = async (id) => {
    await api.patch(`/notifications/${id}/read`);
    dispatch(markNotificationRead(id));
    queryClient.invalidateQueries(['my-notifications']);
  };

  const handleMarkAllRead = async () => {
    await api.patch('/notifications/read-all');
    dispatch(markAllAction());
    queryClient.invalidateQueries(['my-notifications']);
    toast.success('All notifications marked read');
  };

  const handleDelete = async (id) => {
    await api.delete(`/notifications/${id}`);
    queryClient.invalidateQueries(['my-notifications']);
  };

  if (isLoading) return <Spinner text="Loading notifications..." />;
  const notifications = data?.notifications || [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-slate-900">Notifications</h1>
        {notifications.some((n) => !n.isRead) && (
          <button type="button" onClick={handleMarkAllRead} className="btn-secondary !py-1.5 text-xs">
            <CheckCheck className="h-4 w-4" /> Mark all read
          </button>
        )}
      </div>

      {notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="You're all caught up"
          description="Real-time updates for gigs, proposals, payments, and reviews appear here."
        />
      ) : (
        <div className="space-y-2">
          {notifications.map((n) => (
            <div
              key={n._id}
              className={`card flex items-start justify-between gap-4 !p-4 ${
                n.isRead ? 'opacity-75' : 'border-indigo-200 bg-indigo-50/40'
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <Badge variant={n.isRead ? 'slate' : 'indigo'}>{n.type.replace('_', ' ')}</Badge>
                  <span className="text-xs text-slate-400">
                    {new Date(n.createdAt).toLocaleString()}
                  </span>
                </div>
                <h3 className="mt-1.5 text-sm font-bold text-slate-900">{n.title}</h3>
                <p className="text-sm text-slate-600">{n.message}</p>
                {n.link && (
                  <Link
                    to={n.link}
                    onClick={() => !n.isRead && handleMarkRead(n._id)}
                    className="mt-1 inline-block text-xs font-semibold text-indigo-600 hover:underline"
                  >
                    View Details →
                  </Link>
                )}
              </div>
              <div className="flex gap-2">
                {!n.isRead && (
                  <button
                    type="button"
                    onClick={() => handleMarkRead(n._id)}
                    className="text-xs font-semibold text-indigo-600 hover:underline"
                  >
                    Mark read
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDelete(n._id)}
                  className="text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default NotificationsPage;
