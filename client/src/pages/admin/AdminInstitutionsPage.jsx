import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '../../lib/api';
import { Badge } from '../../components/ui/Badge';

export function AdminInstitutionsPage() {
  const [institutions, setInstitutions] = useState([]);

  const load = async () => {
    const { data } = await api.get('/dashboard/admin/institutions');
    setInstitutions(data.institutions || []);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const updateStatus = async (id, registrationStatus) => {
    await api.patch(`/dashboard/admin/institutions/${id}`, { registrationStatus });
    toast.success(`Institution marked ${registrationStatus}.`);
    load();
  };

  return (
    <div className="panel-card overflow-hidden">
      <div className="border-b border-slate-100 dark:border-slate-800 px-6 py-4">
        <h2 className="text-lg font-extrabold text-navy-900 dark:text-white">Institution Management</h2>
        <p className="text-xs text-slate-500">Approve or reject institutional onboarding requests.</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 dark:bg-navy-950/60 text-xs uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-5 py-3">Institution</th>
              <th className="px-5 py-3">Code</th>
              <th className="px-5 py-3">Type</th>
              <th className="px-5 py-3">Contact</th>
              <th className="px-5 py-3">Status</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {institutions.map((inst) => (
              <tr key={inst._id}>
                <td className="px-5 py-3.5 text-xs">
                  <p className="font-bold text-navy-900 dark:text-white">{inst.name}</p>
                  <p className="text-slate-400">{inst.city || inst.address}</p>
                </td>
                <td className="px-5 py-3.5 font-mono text-xs">{inst.code}</td>
                <td className="px-5 py-3.5 text-xs capitalize">{inst.type.replace(/_/g, ' ')}</td>
                <td className="px-5 py-3.5 text-xs text-slate-500">{inst.contactEmail}</td>
                <td className="px-5 py-3.5"><Badge status={inst.registrationStatus} /></td>
                <td className="px-5 py-3.5 text-right space-x-2 whitespace-nowrap">
                  {inst.registrationStatus === 'pending' && (
                    <>
                      <button
                        onClick={() => updateStatus(inst._id, 'approved')}
                        className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white"
                      >
                        Approve
                      </button>
                      <button
                        onClick={() => updateStatus(inst._id, 'rejected')}
                        className="rounded-lg bg-rose-600 px-3 py-1 text-xs font-semibold text-white"
                      >
                        Reject
                      </button>
                    </>
                  )}
                  {inst.registrationStatus === 'approved' && (
                    <button
                      onClick={() => updateStatus(inst._id, 'suspended')}
                      className="btn-secondary py-1 px-3 text-xs"
                    >
                      Suspend
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
