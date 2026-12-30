import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { Badge } from '../../components/ui/Badge';
import { formatDateTime } from '../../lib/constants';

export function AdminAuditLogsPage() {
  const [logs, setLogs] = useState([]);

  useEffect(() => {
    api.get('/dashboard/admin/audit-logs').then((r) => setLogs(r.data.logs || [])).catch(() => {});
  }, []);

  return (
    <div className="panel-card overflow-hidden">
      <div className="border-b border-slate-100 dark:border-slate-800 px-6 py-4">
        <h2 className="text-lg font-extrabold text-navy-900 dark:text-white">System Security & Audit Logs</h2>
        <p className="text-xs text-slate-500">Immutable record of authentication, claims, custody, and admin actions.</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 dark:bg-navy-950/60 text-xs uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-5 py-3">Timestamp</th>
              <th className="px-5 py-3">Actor</th>
              <th className="px-5 py-3">Action</th>
              <th className="px-5 py-3">Entity</th>
              <th className="px-5 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {logs.map((log) => (
              <tr key={log._id}>
                <td className="px-5 py-3 text-xs text-slate-500 whitespace-nowrap">{formatDateTime(log.createdAt)}</td>
                <td className="px-5 py-3 text-xs">
                  <span className="font-semibold text-navy-900 dark:text-white">{log.actorEmail}</span>{' '}
                  <span className="text-slate-400">({log.actorRole})</span>
                </td>
                <td className="px-5 py-3 font-mono text-xs font-semibold text-electric-600">{log.action}</td>
                <td className="px-5 py-3 text-xs text-slate-500">{log.entityType}</td>
                <td className="px-5 py-3">
                  <Badge
                    status={log.status === 'success' ? 'approved' : log.status === 'warning' ? 'medium' : 'rejected'}
                    label={log.status}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
