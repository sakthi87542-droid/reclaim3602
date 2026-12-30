import { useEffect, useState } from 'react';
import { Sparkles, RefreshCw, ShieldCheck, Package, MapPin, Calendar } from 'lucide-react';
import toast from 'react-hot-toast';
import { api, resolveImageUrl } from '../../lib/api';
import { formatDate } from '../../lib/constants';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { useAuth } from '../../context/AuthContext';

export function MatchesPage() {
  const { user } = useAuth();
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [claimMatch, setClaimMatch] = useState(null);
  const [ownershipStatement, setOwnershipStatement] = useState('');
  const [answers, setAnswers] = useState([]);

  const loadMatches = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/matches');
      setMatches(data.matches || []);
    } catch {
      toast.error('Failed to load AI matches.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMatches();
  }, []);

  const runScan = async () => {
    setScanning(true);
    try {
      const { data } = await api.post('/matches/run', {});
      toast.success(`AI matching scan finished (${data.count} matches analysed).`);
      loadMatches();
    } catch {
      toast.error('Could not run matching scan.');
    } finally {
      setScanning(false);
    }
  };

  const openClaim = (match) => {
    setClaimMatch(match);
    setOwnershipStatement('');
    const qs = match.foundItemId?.verificationQuestions || [
      'What unique mark, scratch, or feature does the item have?',
      'What was stored inside or attached to the item?',
    ];
    setAnswers(qs.map((q) => ({ question: q, answer: '' })));
  };

  const submitClaim = async (e) => {
    e.preventDefault();
    try {
      const fd = new FormData();
      fd.append('foundItemId', claimMatch.foundItemId._id);
      fd.append('lostItemId', claimMatch.lostItemId._id);
      fd.append('matchId', claimMatch._id);
      fd.append('ownershipStatement', ownershipStatement);
      fd.append('verificationAnswers', JSON.stringify(answers));
      await api.post('/claims', fd);
      toast.success('Ownership claim submitted for staff verification.');
      setClaimMatch(null);
      loadMatches();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Claim failed.');
    }
  };

  const reviewMatch = async (id, status) => {
    try {
      await api.patch(`/matches/${id}/review`, { status });
      toast.success(`Match marked as ${status}.`);
      loadMatches();
    } catch {
      toast.error('Review update failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="panel-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-electric-600 dark:text-cyanaccent-400">
            <Sparkles className="h-3.5 w-3.5" /> AI Matching Engine
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Confidence scores are AI estimates — never automatic proof of ownership. Staff verify every claim privately.
          </p>
        </div>
        <button onClick={runScan} disabled={scanning} className="btn-primary">
          <RefreshCw className={`h-4 w-4 ${scanning ? 'animate-spin' : ''}`} />
          {scanning ? 'Scanning...' : 'Run AI Match Scan'}
        </button>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => <div key={i} className="panel-card h-56 animate-pulse" />)}
        </div>
      ) : matches.length === 0 ? (
        <div className="panel-card p-12 text-center">
          <Sparkles className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3 text-sm font-bold text-navy-900 dark:text-white">No AI matches yet</p>
          <p className="text-xs text-slate-500 mt-1">Run a match scan after reporting lost or found items.</p>
        </div>
      ) : (
        <div className="space-y-5">
          {matches.map((m) => (
            <div key={m._id} className="panel-card overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-navy-950/60 px-5 py-3">
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-electric-500 to-cyanaccent-500 px-3 py-1 text-xs font-extrabold text-white">
                    {m.score}% Match
                  </span>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Engine: {m.matchingEngine === 'gemini' ? 'Google Gemini AI' : 'Hybrid Attribute Scorer'}
                  </span>
                  <Badge status={m.status} />
                </div>
                {m.flaggedForStaffReview && (
                  <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
                    Staff Review Suggested
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 gap-6 p-5 md:grid-cols-2">
                {/* Lost Item */}
                <div className="flex gap-4 rounded-xl border border-slate-200/70 dark:border-slate-800 p-4">
                  <div className="h-20 w-20 shrink-0 rounded-xl bg-blue-50 dark:bg-navy-800 flex items-center justify-center overflow-hidden">
                    {m.lostItemId?.images?.[0]?.url ? (
                      <img src={resolveImageUrl(m.lostItemId.images[0].url)} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <Package className="h-7 w-7 text-electric-400" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-electric-600">Lost Report</span>
                    <h4 className="text-sm font-bold text-navy-900 dark:text-white truncate">{m.lostItemId?.itemName}</h4>
                    <p className="mt-1 text-xs text-slate-500 line-clamp-2">{m.lostItemId?.description}</p>
                    <p className="mt-2 flex items-center gap-1 text-[11px] text-slate-400">
                      <MapPin className="h-3 w-3" /> {m.lostItemId?.lastSeenLocation}
                    </p>
                    <p className="flex items-center gap-1 text-[11px] text-slate-400">
                      <Calendar className="h-3 w-3" /> {formatDate(m.lostItemId?.lostDate)}
                    </p>
                  </div>
                </div>

                {/* Found Item */}
                <div className="flex gap-4 rounded-xl border border-slate-200/70 dark:border-slate-800 p-4">
                  <div className="h-20 w-20 shrink-0 rounded-xl bg-emerald-50 dark:bg-navy-800 flex items-center justify-center overflow-hidden">
                    {m.foundItemId?.images?.[0]?.url ? (
                      <img src={resolveImageUrl(m.foundItemId.images[0].url)} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <Package className="h-7 w-7 text-emerald-500" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">Found Item</span>
                    <h4 className="text-sm font-bold text-navy-900 dark:text-white truncate">{m.foundItemId?.itemName}</h4>
                    <p className="mt-1 text-xs text-slate-500 line-clamp-2">{m.foundItemId?.description}</p>
                    <p className="mt-2 flex items-center gap-1 text-[11px] text-slate-400">
                      <MapPin className="h-3 w-3" /> {m.foundItemId?.foundLocation}
                    </p>
                    <p className="flex items-center gap-1 text-[11px] text-slate-400">
                      <Calendar className="h-3 w-3" /> {formatDate(m.foundItemId?.foundDate)}
                    </p>
                  </div>
                </div>
              </div>

              <div className="px-5 pb-5 space-y-4">
                <div className="rounded-xl bg-blue-50/60 dark:bg-navy-950/60 border border-blue-100 dark:border-slate-800 p-3.5 text-xs text-slate-700 dark:text-slate-300">
                  <strong className="text-navy-900 dark:text-white">AI Explanation: </strong>
                  {m.explanation}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="h-2 flex-1 min-w-[160px] max-w-xs overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-electric-500 to-cyanaccent-500"
                      style={{ width: `${m.score}%` }}
                    />
                  </div>
                  <div className="flex gap-2">
                    {(user?.role === 'staff' || user?.role === 'admin') && m.status === 'suggested' && (
                      <>
                        <button onClick={() => reviewMatch(m._id, 'reviewed')} className="btn-secondary py-1.5 text-xs">
                          Mark Reviewed
                        </button>
                        <button onClick={() => reviewMatch(m._id, 'dismissed')} className="btn-secondary py-1.5 text-xs text-rose-600">
                          Dismiss
                        </button>
                      </>
                    )}
                    {user?.role === 'user' && m.status !== 'claimed' && (
                      <button onClick={() => openClaim(m)} className="btn-primary py-2 text-xs">
                        <ShieldCheck className="h-3.5 w-3.5" /> Submit Claim
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(claimMatch)}
        onClose={() => setClaimMatch(null)}
        title="Claim Matched Item"
        subtitle="Your private answers will only be visible to authorised staff."
      >
        <form onSubmit={submitClaim} className="space-y-4">
          <div>
            <label className="label-text">Ownership Statement *</label>
            <textarea
              required
              minLength={10}
              rows={3}
              className="input-field"
              value={ownershipStatement}
              onChange={(e) => setOwnershipStatement(e.target.value)}
            />
          </div>
          {answers.map((a, idx) => (
            <div key={idx}>
              <label className="label-text">{a.question}</label>
              <input
                required
                className="input-field"
                value={a.answer}
                onChange={(e) =>
                  setAnswers((prev) =>
                    prev.map((item, i) => (i === idx ? { ...item, answer: e.target.value } : item))
                  )
                }
              />
            </div>
          ))}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setClaimMatch(null)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Submit Claim</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
