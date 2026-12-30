import { Bell, CheckCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useNotifications } from '../../context/SocketContext';
import { formatDateTime } from '../../lib/constants';

export function NotificationsPage() {
  const { notifications, unreadCount, markRead, markAllRead } = useNotifications();
  const navigate = useNavigate();

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      <div className="panel-card p-5 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-extrabold text-navy-900 dark:text-white">Notification Centre</h2>
          <p className="text-xs text-slate-500">{unreadCount} unread real-time notifications</p>
        </div>
        {unreadCount > 0 && (
          <button onClick={markAllRead} className="btn-secondary py-2 text-xs">
            <CheckCheck className="h-4 w-4" /> Mark All Read
          </button>
        )}
      </div>

      <div className="panel-card divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
        {notifications.length === 0 ? (
          <div className="p-12 text-center">
            <Bell className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-2 text-sm text-slate-500">You&apos;re all caught up!</p>
          </div>
        ) : (
          notifications.map((n) => (
            <div
              key={n._id}
              onClick={() => {
                if (!n.isRead) markRead(n._id);
                if (n.link) navigate(n.link);
              }}
              className={`cursor-pointer p-4 transition hover:bg-slate-50 dark:hover:bg-navy-800 ${
                !n.isRead ? 'bg-blue-50/50 dark:bg-blue-950/20' : ''
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <h4 className="text-sm font-bold text-navy-900 dark:text-white">{n.title}</h4>
                <span className="text-[11px] text-slate-400 whitespace-nowrap">{formatDateTime(n.createdAt)}</span>
              </div>
              <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">{n.message}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
