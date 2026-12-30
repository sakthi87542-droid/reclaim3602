import { useState } from 'react';
import { QrCode, CheckCircle2, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../../lib/api';
import { formatDateTime } from '../../lib/constants';
import { Badge } from '../../components/ui/Badge';

export function QRVerifyPage() {
  const [input, setInput] = useState('');
  const [result, setResult] = useState(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const validate = async (e) => {
    e.preventDefault();
    setBusy(true);
    setResult(null);
    try {
      const { data } = await api.post('/qr/validate', { codeOrPayload: input.trim() });
      setResult(data.collectionCode);
      toast.success('Valid one-time collection token verified!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Invalid or expired collection code.');
    } finally {
      setBusy(false);
    }
  };

  const completeHandover = async () => {
    setBusy(true);
    try {
      await api.post('/qr/handover', {
        collectionCodeId: result._id,
        handoverNote: note,
      });
      toast.success('Handover complete! Token invalidated & custody chain finalized.');
      setResult(null);
      setInput('');
      setNote('');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Handover failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="panel-card p-6 sm:p-8 space-y-5">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-electric-500/10 text-electric-600 dark:text-cyanaccent-400">
            <QrCode className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-xl font-extrabold text-navy-900 dark:text-white">QR & Handover Verification</h2>
            <p className="text-xs text-slate-500">Paste scanned QR payload or enter the one-time short code (e.g. RC-A1B2C3).</p>
          </div>
        </div>

        <form onSubmit={validate} className="space-y-4">
          <div>
            <label className="label-text">One-Time Collection Code / QR Payload</label>
            <input
              required
              className="input-field font-mono uppercase"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="RC-XXXXXX or paste scanned QR JSON"
            />
          </div>
          <button disabled={busy} type="submit" className="btn-primary w-full">
            <ShieldCheck className="h-4 w-4" />
            {busy ? 'Validating...' : 'Validate Collection Pass'}
          </button>
        </form>
      </div>

      {result && (
        <div className="panel-card border-emerald-300 dark:border-emerald-700 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-emerald-600">
              <CheckCircle2 className="h-5 w-5" /> Token Valid & Ready for Handover
            </span>
            <Badge status={result.status} />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 rounded-xl bg-slate-50 dark:bg-navy-950/60 p-4 text-xs">
            <div>
              <p className="text-slate-400 uppercase font-semibold">Item</p>
              <p className="font-bold text-navy-900 dark:text-white">{result.foundItemId?.itemName}</p>
              <p className="font-mono text-slate-500">{result.foundItemId?.itemCode}</p>
            </div>
            <div>
              <p className="text-slate-400 uppercase font-semibold">Verified Owner</p>
              <p className="font-bold text-navy-900 dark:text-white">{result.claimantId?.fullName}</p>
              <p className="text-slate-500">{result.claimantId?.email}</p>
            </div>
            <div>
              <p className="text-slate-400 uppercase font-semibold">Claim Reference</p>
              <p className="font-mono font-bold">{result.claimId?.claimCode}</p>
            </div>
            <div>
              <p className="text-slate-400 uppercase font-semibold">Expires</p>
              <p className="font-semibold">{formatDateTime(result.expiresAt)}</p>
            </div>
          </div>

          <div>
            <label className="label-text">Handover Note (Optional)</label>
            <input
              className="input-field"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="ID checked at desk, item returned in original condition."
            />
          </div>

          <button
            disabled={busy}
            onClick={completeHandover}
            className="w-full rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white hover:bg-emerald-700 transition"
          >
            Confirm Secure Handover & Invalidate Token
          </button>
        </div>
      )}
    </div>
  );
}
