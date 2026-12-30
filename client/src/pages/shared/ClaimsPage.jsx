import { useEffect, useState } from 'react';
import { QrCode, Eye, AlertTriangle, CheckCircle2, XCircle, HelpCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../../lib/api';
import { formatDateTime } from '../../lib/constants';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { useAuth } from '../../context/AuthContext';

export function ClaimsPage() {
  const { user } = useAuth();
  const isStaffOrAdmin = user?.role === 'staff' || user?.role === 'admin';
  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [qrData, setQrData] = useState(null);
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [decisionNote, setDecisionNote] = useState('');
  const [infoResponse, setInfoResponse] = useState('');
  const [busy, setBusy] = useState(false);

  const loadClaims = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/claims');
      setClaims(data.claims || []);
    } catch {
      toast.error('Failed to load claims.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadClaims();
  }, []);

  const openDetail = async (claimId) => {
    try {
      const { data } = await api.get(`/claims/${claimId}`);
      setSelected(data.claim);
      setDecisionNote('');
      setInfoResponse('');
    } catch {
      toast.error('Could not load claim details.');
    }
  };

  const handleDecision = async (status) => {
    setBusy(true);
    try {
      await api.patch(`/claims/${selected._id}/decision`, {
        status,
        decisionReason: status === 'additional_info_required' ? '' : decisionNote,
        additionalInfoRequest: status === 'additional_info_required' ? decisionNote : '',
        staffNotes: decisionNote,
      });
      toast.success(`Claim updated to ${status.replace(/_/g, ' ')}.`);
      setSelected(null);
      loadClaims();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRespond = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api.patch(`/claims/${selected._id}/respond`, { response: infoResponse });
      toast.success('Additional information sent to staff.');
      setSelected(null);
      loadClaims();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to respond.');
    } finally {
      setBusy(false);
    }
  };

  const openQR = async (claim) => {
    try {
      const { data } = await api.get(`/qr/claim/${claim._id}`);
      if (data.collectionCode) {
        setQrData(data.collectionCode);
        setQrModalOpen(true);
      } else if (isStaffOrAdmin && claim.status === 'approved') {
        const gen = await api.post(`/qr/generate/${claim._id}`);
        setQrData(gen.data.collectionCode);
        setQrModalOpen(true);
        toast.success('One-time QR collection code generated!');
      } else {
        toast('Collection QR code has not been issued by staff yet.');
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'QR lookup failed.');
    }
  };

  const generateNewQR = async (claim) => {
    try {
      const gen = await api.post(`/qr/generate/${claim._id}`);
      setQrData(gen.data.collectionCode);
      setQrModalOpen(true);
      toast.success('Fresh one-time QR code generated.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not generate QR code.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="panel-card overflow-hidden">
        <div className="border-b border-slate-100 dark:border-slate-800 px-6 py-4">
          <h2 className="text-lg font-extrabold text-navy-900 dark:text-white">
            {isStaffOrAdmin ? 'Ownership Claims Queue' : 'My Ownership Claims'}
          </h2>
          <p className="text-xs text-slate-500">
            Private verification answers remain encrypted/restricted to authorised reviewers and the claimant.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-navy-950/60 text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3">Claim ID</th>
                <th className="px-5 py-3">Found Item</th>
                {isStaffOrAdmin && <th className="px-5 py-3">Claimant</th>}
                <th className="px-5 py-3">Risk</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3">Submitted</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr><td colSpan={7} className="p-8 text-center text-xs text-slate-400">Loading claims...</td></tr>
              ) : claims.length === 0 ? (
                <tr><td colSpan={7} className="p-10 text-center text-xs text-slate-500">No ownership claims found.</td></tr>
              ) : (
                claims.map((c) => (
                  <tr key={c._id} className="hover:bg-slate-50/70 dark:hover:bg-navy-800/40">
                    <td className="px-5 py-3.5 font-mono text-xs font-bold text-navy-900 dark:text-white">
                      {c.claimCode}
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-navy-900 dark:text-white text-xs">{c.foundItemId?.itemName}</p>
                      <p className="text-[11px] font-mono text-slate-400">{c.foundItemId?.itemCode}</p>
                    </td>
                    {isStaffOrAdmin && (
                      <td className="px-5 py-3.5 text-xs">
                        <p className="font-semibold text-navy-900 dark:text-white">{c.claimantId?.fullName}</p>
                        <p className="text-[11px] text-slate-400">{c.claimantId?.email}</p>
                      </td>
                    )}
                    <td className="px-5 py-3.5">
                      <Badge status={c.riskLevel} label={`${c.riskLevel.toUpperCase()} (${c.riskScore})`} />
                    </td>
                    <td className="px-5 py-3.5"><Badge status={c.status} /></td>
                    <td className="px-5 py-3.5 text-xs text-slate-500 whitespace-nowrap">{formatDateTime(c.createdAt)}</td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap space-x-2">
                      <button
                        onClick={() => openDetail(c._id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-navy-800"
                      >
                        <Eye className="h-3.5 w-3.5" /> View
                      </button>
                      {c.status === 'approved' && (
                        <button
                          onClick={() => (isStaffOrAdmin ? generateNewQR(c) : openQR(c))}
                          className="inline-flex items-center gap-1 rounded-lg bg-electric-500 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-electric-600"
                        >
                          <QrCode className="h-3.5 w-3.5" /> {isStaffOrAdmin ? 'QR Code' : 'View QR'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Claim Detail Modal */}
      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected ? `Claim ${selected.claimCode}` : ''}
        subtitle={selected ? `${selected.foundItemId?.itemName} · ${selected.institutionId?.name}` : ''}
        size="xl"
      >
        {selected && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Badge status={selected.status} />
              <Badge status={selected.riskLevel} label={`Risk Indicator: ${selected.riskLevel.toUpperCase()} (${selected.riskScore}/100)`} />
            </div>

            {selected.riskFlags?.length > 0 && isStaffOrAdmin && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800 p-4 space-y-1">
                <p className="flex items-center gap-1.5 text-xs font-bold text-amber-800 dark:text-amber-300">
                  <AlertTriangle className="h-4 w-4" /> Human Review Risk Indicators (Never Auto-Rejected)
                </p>
                {selected.riskFlags.map((flag, i) => (
                  <p key={i} className="text-xs text-amber-700 dark:text-amber-200">• {flag}</p>
                ))}
              </div>
            )}

            <div className="rounded-xl bg-slate-50 dark:bg-navy-950/60 p-4">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Ownership Statement</p>
              <p className="mt-1.5 text-sm text-navy-900 dark:text-slate-100">{selected.ownershipStatement}</p>
            </div>

            {selected.verificationAnswers?.length > 0 && (
              <div className="rounded-xl border border-blue-100 dark:border-slate-700 bg-blue-50/40 dark:bg-navy-950/40 p-4 space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-electric-600 dark:text-cyanaccent-400">
                  Confidential Verification Answers
                </p>
                {selected.verificationAnswers.map((a, i) => (
                  <div key={i} className="text-xs">
                    <p className="font-semibold text-slate-600 dark:text-slate-300">{a.question}</p>
                    <p className="mt-0.5 text-sm font-medium text-navy-900 dark:text-white">{a.answer}</p>
                  </div>
                ))}
              </div>
            )}

            {isStaffOrAdmin && selected.foundItemId?.sensitiveDetails && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 dark:bg-emerald-950/20 dark:border-emerald-800 p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                  Staff-Only Intake Reference Note
                </p>
                <p className="mt-1 text-sm text-emerald-900 dark:text-emerald-100">
                  {selected.foundItemId.sensitiveDetails}
                </p>
              </div>
            )}

            {selected.status === 'additional_info_required' && !isStaffOrAdmin && (
              <form onSubmit={handleRespond} className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-4">
                <p className="text-xs font-semibold text-orange-600">
                  Staff Request: {selected.additionalInfoRequest}
                </p>
                <textarea
                  required
                  rows={2}
                  className="input-field"
                  placeholder="Provide the requested verification evidence..."
                  value={infoResponse}
                  onChange={(e) => setInfoResponse(e.target.value)}
                />
                <button disabled={busy} type="submit" className="btn-primary text-xs">
                  Send Additional Details
                </button>
              </form>
            )}

            {isStaffOrAdmin && !['completed', 'rejected'].includes(selected.status) && (
              <div className="space-y-3 border-t border-slate-100 dark:border-slate-800 pt-4">
                <label className="label-text">Decision Reason / Evidence Request Note</label>
                <textarea
                  rows={2}
                  className="input-field"
                  value={decisionNote}
                  onChange={(e) => setDecisionNote(e.target.value)}
                  placeholder="Document why this claim is approved, rejected, or needs more info..."
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    disabled={busy}
                    onClick={() => handleDecision('under_review')}
                    className="btn-secondary text-xs"
                  >
                    Mark Under Review
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => handleDecision('additional_info_required')}
                    className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                  >
                    <HelpCircle className="h-3.5 w-3.5" /> Request Info
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => handleDecision('approved')}
                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" /> Approve Claim
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => handleDecision('rejected')}
                    className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                  >
                    <XCircle className="h-3.5 w-3.5" /> Reject
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* QR Display Modal */}
      <Modal
        open={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        title="One-Time Collection QR Pass"
        subtitle="Present this QR or short code to authorised staff during handover. Contains zero private user data."
        size="sm"
      >
        {qrData && (
          <div className="text-center space-y-4">
            <div className="mx-auto w-fit rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
              <img src={qrData.qrDataUrl} alt="Collection QR" className="h-56 w-56" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">One-Time Collection Code</p>
              <p className="mt-1 font-mono text-2xl font-extrabold tracking-widest text-navy-900 dark:text-cyanaccent-400">
                {qrData.shortCode}
              </p>
            </div>
            <div className="text-xs text-slate-500">
              Status: <Badge status={qrData.status} /> · Expires {formatDateTime(qrData.expiresAt)}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
