import { useEffect, useState } from 'react';
import { Search, ShieldCheck, Plus } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../../lib/api';
import { CustodyTimeline } from '../../components/ui/CustodyTimeline';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { useAuth } from '../../context/AuthContext';

export function CustodyPage() {
  const { user } = useAuth();
  const isStaffOrAdmin = user?.role === 'staff' || user?.role === 'admin';
  const [items, setItems] = useState([]);
  const [searchCode, setSearchCode] = useState('');
  const [selectedItem, setSelectedItem] = useState(null);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);

  const [transferModal, setTransferModal] = useState(false);
  const [colleagues, setColleagues] = useState([]);
  const [transferForm, setTransferForm] = useState({
    eventType: 'internal_transfer',
    newCustodianId: '',
    transferLocation: '',
    transferReason: '',
  });

  useEffect(() => {
    api.get('/items/found', { params: { limit: 30 } }).then((res) => {
      const list = res.data.items || [];
      setItems(list);
      if (list.length > 0 && !selectedItem) {
        inspectItem(list[0].itemCode);
      }
    }).catch(() => {});

    if (isStaffOrAdmin) {
      api.get('/dashboard/staff/colleagues').then((res) => setColleagues(res.data.staff || [])).catch(() => {});
    }
  }, []);

  const inspectItem = async (ref) => {
    if (!ref) return;
    setLoading(true);
    try {
      const { data } = await api.get(`/custody/item/${ref}`);
      setSelectedItem(data.foundItem);
      setEvents(data.events || []);
      setSearchCode(data.foundItem.itemCode);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Item not found.');
    } finally {
      setLoading(false);
    }
  };

  const recordTransfer = async (e) => {
    e.preventDefault();
    try {
      await api.post('/custody/transfer', {
        foundItemId: selectedItem._id,
        ...transferForm,
        idempotencyKey: `${selectedItem._id}-${Date.now()}`,
      });
      toast.success('Append-only custody event recorded!');
      setTransferModal(false);
      setTransferForm({ eventType: 'internal_transfer', newCustodianId: '', transferLocation: '', transferReason: '' });
      inspectItem(selectedItem.itemCode);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Transfer failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="panel-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-extrabold text-navy-900 dark:text-white flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-electric-500" />
              Digital Chain-of-Custody Ledger
            </h2>
            <p className="text-xs text-slate-500">
              Append-only, SHA-256 hash-linked audit trail from item discovery to verified handover.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              inspectItem(searchCode.trim());
            }}
            className="flex gap-2"
          >
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                className="input-field pl-9 w-52 font-mono text-xs uppercase"
                placeholder="Enter Item ID (FND-...)"
                value={searchCode}
                onChange={(e) => setSearchCode(e.target.value)}
              />
            </div>
            <button type="submit" className="btn-primary text-xs">Track</button>
          </form>
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {items.slice(0, 6).map((item) => (
            <button
              key={item._id}
              onClick={() => inspectItem(item.itemCode)}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-mono font-semibold transition ${
                selectedItem?.itemCode === item.itemCode
                  ? 'border-electric-500 bg-electric-50 text-electric-600 dark:bg-blue-950/60 dark:text-cyanaccent-400'
                  : 'border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-50 dark:hover:bg-navy-800'
              }`}
            >
              {item.itemCode} · {item.itemName.slice(0, 18)}
            </button>
          ))}
        </div>
      </div>

      {selectedItem && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-4 space-y-4">
            <div className="panel-card p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-mono text-xs text-slate-400">{selectedItem.itemCode}</p>
                  <h3 className="text-base font-bold text-navy-900 dark:text-white">{selectedItem.itemName}</h3>
                </div>
                <Badge status={selectedItem.status} />
              </div>
              <div className="space-y-2 text-xs text-slate-600 dark:text-slate-300 border-t border-slate-100 dark:border-slate-800 pt-3">
                <p><strong>Institution:</strong> {selectedItem.institutionId?.name}</p>
                <p><strong>Storage:</strong> {selectedItem.storageLocation}</p>
                <p><strong>Current Custodian:</strong> {selectedItem.currentCustodianId?.fullName || 'Pending intake'}</p>
                <p><strong>Total Audit Events:</strong> {events.length}</p>
              </div>
              {isStaffOrAdmin && selectedItem.status !== 'recovered' && (
                <button onClick={() => setTransferModal(true)} className="btn-primary w-full text-xs">
                  <Plus className="h-4 w-4" /> Log Custody Event / Transfer
                </button>
              )}
            </div>
          </div>

          <div className="lg:col-span-8 panel-card p-6">
            <h3 className="mb-5 text-sm font-extrabold uppercase tracking-wider text-slate-500">
              Chronological Custody Timeline
            </h3>
            {loading ? (
              <div className="h-40 animate-pulse rounded-xl bg-slate-100 dark:bg-navy-800" />
            ) : (
              <CustodyTimeline events={events} />
            )}
          </div>
        </div>
      )}

      <Modal
        open={transferModal}
        onClose={() => setTransferModal(false)}
        title="Record Authorised Custody Event"
        subtitle="Events are permanently appended to the tamper-evident ledger and cannot be edited or deleted."
      >
        <form onSubmit={recordTransfer} className="space-y-4">
          <div>
            <label className="label-text">Event Type</label>
            <select
              className="input-field"
              value={transferForm.eventType}
              onChange={(e) => setTransferForm({ ...transferForm, eventType: e.target.value })}
            >
              <option value="received_by_staff">Received by Staff</option>
              <option value="stored">Stored in Designated Location</option>
              <option value="internal_transfer">Internal Transfer to Staff Member</option>
            </select>
          </div>
          <div>
            <label className="label-text">New Custodian (Authorised Staff)</label>
            <select
              className="input-field"
              value={transferForm.newCustodianId}
              onChange={(e) => setTransferForm({ ...transferForm, newCustodianId: e.target.value })}
            >
              <option value="">Assign to myself ({user?.fullName})</option>
              {colleagues.map((s) => (
                <option key={s._id} value={s._id}>{s.fullName} ({s.email})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-text">Transfer / Storage Location *</label>
            <input
              required
              className="input-field"
              value={transferForm.transferLocation}
              onChange={(e) => setTransferForm({ ...transferForm, transferLocation: e.target.value })}
              placeholder="e.g. Main Security Vault — Shelf B4"
            />
          </div>
          <div>
            <label className="label-text">Transfer Reason *</label>
            <textarea
              required
              rows={2}
              className="input-field"
              value={transferForm.transferReason}
              onChange={(e) => setTransferForm({ ...transferForm, transferReason: e.target.value })}
              placeholder="e.g. Moving to climate-controlled electronics vault."
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setTransferModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Commit Event</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
