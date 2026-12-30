import { useEffect, useState } from 'react';
import { ArrowLeftRight, Plus } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../../lib/api';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { formatDateTime } from '../../lib/constants';

export function TransfersPage() {
  const [transfers, setTransfers] = useState([]);
  const [foundItems, setFoundItems] = useState([]);
  const [institutions, setInstitutions] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ foundItemId: '', toInstitutionId: '', reason: '', notes: '' });

  const loadAll = async () => {
    try {
      const [tRes, fRes, iRes] = await Promise.all([
        api.get('/transfers'),
        api.get('/items/found', { params: { limit: 50 } }),
        api.get('/public/institutions'),
      ]);
      setTransfers(tRes.data.transfers || []);
      setFoundItems((fRes.data.items || []).filter((x) => x.status !== 'recovered'));
      setInstitutions(iRes.data.institutions || []);
    } catch {
      toast.error('Failed to load transfers.');
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const createTransfer = async (e) => {
    e.preventDefault();
    try {
      await api.post('/transfers', form);
      toast.success('Institution transfer request created!');
      setModalOpen(false);
      setForm({ foundItemId: '', toInstitutionId: '', reason: '', notes: '' });
      loadAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Transfer request failed.');
    }
  };

  const act = async (id, action) => {
    try {
      await api.patch(`/transfers/${id}/action`, { action });
      toast.success(`Transfer marked: ${action}`);
      loadAll();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="panel-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-extrabold text-navy-900 dark:text-white flex items-center gap-2">
            <ArrowLeftRight className="h-5 w-5 text-electric-500" />
            Institution-to-Institution Transfers
          </h2>
          <p className="text-xs text-slate-500">
            Receiving institutions must confirm receipt before a transfer is finalized in the custody ledger.
          </p>
        </div>
        <button onClick={() => setModalOpen(true)} className="btn-primary text-xs">
          <Plus className="h-4 w-4" /> New Transfer Request
        </button>
      </div>

      <div className="panel-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-navy-950/60 text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3">Code</th>
                <th className="px-5 py-3">Item</th>
                <th className="px-5 py-3">Route</th>
                <th className="px-5 py-3">Reason</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {transfers.length === 0 ? (
                <tr><td colSpan={6} className="p-8 text-center text-xs text-slate-500">No transfer requests yet.</td></tr>
              ) : (
                transfers.map((t) => (
                  <tr key={t._id}>
                    <td className="px-5 py-3.5 font-mono text-xs font-bold">{t.transferCode}</td>
                    <td className="px-5 py-3.5 text-xs">
                      <p className="font-semibold text-navy-900 dark:text-white">{t.foundItemId?.itemName}</p>
                      <p className="font-mono text-[11px] text-slate-400">{t.foundItemId?.itemCode}</p>
                    </td>
                    <td className="px-5 py-3.5 text-xs">
                      <span className="font-semibold">{t.fromInstitutionId?.code}</span> →{' '}
                      <span className="font-semibold text-electric-600">{t.toInstitutionId?.code}</span>
                      <p className="text-[11px] text-slate-400">{formatDateTime(t.createdAt)}</p>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-300 max-w-xs truncate">{t.reason}</td>
                    <td className="px-5 py-3.5"><Badge status={t.status} /></td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap space-x-1.5">
                      {t.status === 'requested' && (
                        <>
                          <button onClick={() => act(t._id, 'approve')} className="btn-secondary py-1 px-2.5 text-xs">Approve</button>
                          <button onClick={() => act(t._id, 'reject')} className="rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-semibold text-rose-600">Reject</button>
                        </>
                      )}
                      {t.status === 'approved' && (
                        <button onClick={() => act(t._id, 'dispatch')} className="btn-primary py-1 px-2.5 text-xs">Dispatch</button>
                      )}
                      {t.status === 'in_transit' && (
                        <button onClick={() => act(t._id, 'receive')} className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white">Confirm Receipt</button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Institution Transfer Request">
        <form onSubmit={createTransfer} className="space-y-4">
          <div>
            <label className="label-text">Found Item *</label>
            <select
              required
              className="input-field"
              value={form.foundItemId}
              onChange={(e) => setForm({ ...form, foundItemId: e.target.value })}
            >
              <option value="">Select item...</option>
              {foundItems.map((i) => (
                <option key={i._id} value={i._id}>{i.itemCode} — {i.itemName}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-text">Destination Institution *</label>
            <select
              required
              className="input-field"
              value={form.toInstitutionId}
              onChange={(e) => setForm({ ...form, toInstitutionId: e.target.value })}
            >
              <option value="">Select destination...</option>
              {institutions.map((i) => (
                <option key={i._id} value={i._id}>{i.name} ({i.code})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-text">Transfer Reason *</label>
            <textarea
              required
              rows={2}
              className="input-field"
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              placeholder="Explain why the item is being transferred to this institution..."
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Submit Request</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
