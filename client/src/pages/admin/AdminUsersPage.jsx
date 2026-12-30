import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '../../lib/api';
import { Badge } from '../../components/ui/Badge';
import { formatDate } from '../../lib/constants';

export function AdminUsersPage() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');

  const load = async () => {
    const { data } = await api.get('/dashboard/admin/users', { params: { search, role: roleFilter } });
    setUsers(data.users || []);
  };

  useEffect(() => {
    load().catch(() => {});
  }, [roleFilter]);

  const toggleStatus = async (user) => {
    const next = user.accountStatus === 'active' ? 'suspended' : 'active';
    await api.patch(`/dashboard/admin/users/${user._id}`, { accountStatus: next });
    toast.success(`User ${next}.`);
    load();
  };

  return (
    <div className="space-y-5">
      <div className="panel-card p-4 flex flex-wrap gap-3">
        <input
          className="input-field max-w-xs"
          placeholder="Search name or email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && load()}
        />
        <select className="input-field max-w-[160px]" value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)}>
          <option value="">All Roles</option>
          <option value="user">User</option>
          <option value="staff">Staff</option>
          <option value="admin">Admin</option>
        </select>
        <button onClick={load} className="btn-primary text-xs">Filter</button>
      </div>

      <div className="panel-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-navy-950/60 text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3">User</th>
                <th className="px-5 py-3">Role</th>
                <th className="px-5 py-3">Institution</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Joined</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {users.map((u) => (
                <tr key={u._id}>
                  <td className="px-5 py-3.5 text-xs">
                    <p className="font-bold text-navy-900 dark:text-white">{u.fullName}</p>
                    <p className="text-slate-400">{u.email}</p>
                  </td>
                  <td className="px-5 py-3.5 text-xs uppercase font-bold text-electric-600">{u.role}</td>
                  <td className="px-5 py-3.5 text-xs text-slate-500">{u.institutionId?.name || '—'}</td>
                  <td className="px-5 py-3.5"><Badge status={u.accountStatus} /></td>
                  <td className="px-5 py-3.5 text-xs text-slate-500">{formatDate(u.createdAt)}</td>
                  <td className="px-5 py-3.5 text-right">
                    {u.role !== 'admin' && (
                      <button
                        onClick={() => toggleStatus(u)}
                        className="btn-secondary py-1 px-3 text-xs"
                      >
                        {u.accountStatus === 'active' ? 'Suspend' : 'Activate'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
