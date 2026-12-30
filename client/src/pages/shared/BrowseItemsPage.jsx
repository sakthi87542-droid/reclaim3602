import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, MapPin, Calendar, Building2, Package, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { api, resolveImageUrl } from '../../lib/api';
import { ITEM_CATEGORIES, formatDate } from '../../lib/constants';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { useAuth } from '../../context/AuthContext';

export function BrowseItemsPage({ standalone = false }) {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [location, setLocation] = useState('');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });

  const [claimItem, setClaimItem] = useState(null);
  const [ownershipStatement, setOwnershipStatement] = useState('');
  const [answers, setAnswers] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  const loadItems = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/items/found', {
        params: { search, category, location, sort, page, limit: 12 },
      });
      setItems(data.items || []);
      setPagination(data.pagination || { total: 0, totalPages: 1 });
    } catch {
      toast.error('Failed to load found items.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadItems();
  }, [category, sort, page]);

  const openClaimModal = (item) => {
    if (!user) {
      toast.error('Please log in to submit an ownership claim.');
      return;
    }
    setClaimItem(item);
    setOwnershipStatement('');
    const qs = item.verificationQuestions || [
      'What unique mark, scratch, or feature does the item have?',
      'What was stored inside or attached to the item?',
    ];
    setAnswers(qs.map((q) => ({ question: q, answer: '' })));
  };

  const submitClaim = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('foundItemId', claimItem._id);
      fd.append('ownershipStatement', ownershipStatement);
      fd.append('verificationAnswers', JSON.stringify(answers));
      await api.post('/claims', fd);
      toast.success('Ownership claim submitted! Authorised staff will review it privately.');
      setClaimItem(null);
      loadItems();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not submit claim.');
    } finally {
      setSubmitting(false);
    }
  };

  const content = (
    <div className="space-y-6">
      <div className="panel-card p-4 sm:p-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
            <input
              className="input-field pl-10"
              placeholder="Search item name, brand, description..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && (setPage(1), loadItems())}
            />
          </div>
          <select
            className="input-field"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Categories</option>
            {ITEM_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <input
            className="input-field"
            placeholder="Filter location..."
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && (setPage(1), loadItems())}
          />
          <button
            onClick={() => {
              setPage(1);
              loadItems();
            }}
            className="btn-primary"
          >
            Apply Filters
          </button>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>Showing {items.length} of {pagination.total} found items (sensitive details redacted)</span>
          <select
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-2.5 py-1 text-xs"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            <option value="newest">Newest Reported</option>
            <option value="date_desc">Date Found (Recent)</option>
            <option value="date_asc">Date Found (Oldest)</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="panel-card h-72 animate-pulse bg-slate-200/60 dark:bg-navy-900" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="panel-card p-12 text-center">
          <Package className="mx-auto h-10 w-10 text-slate-300" />
          <p className="mt-3 text-sm font-semibold text-navy-900 dark:text-white">No matching found items</p>
          <p className="text-xs text-slate-500">Try clearing your filters or file a lost item report for AI alerts.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <div key={item._id} className="panel-card overflow-hidden flex flex-col hover:shadow-soft transition-all">
              <div className="relative h-44 bg-gradient-to-br from-navy-900/5 to-electric-500/10 dark:from-navy-800 dark:to-navy-950 flex items-center justify-center">
                {item.images?.[0]?.url ? (
                  <img
                    src={resolveImageUrl(item.images[0].url)}
                    alt={item.itemName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Package className="h-12 w-12 text-slate-300 dark:text-slate-600" />
                )}
                <div className="absolute left-3 top-3">
                  <Badge status={item.status} />
                </div>
                <span className="absolute right-3 top-3 rounded-full bg-white/90 dark:bg-navy-900/90 px-2.5 py-0.5 text-[11px] font-bold text-navy-900 dark:text-white">
                  {item.category}
                </span>
              </div>

              <div className="flex flex-1 flex-col p-5">
                <p className="text-[11px] font-mono text-slate-400">{item.itemCode}</p>
                <h3 className="mt-1 text-base font-bold text-navy-900 dark:text-white line-clamp-1">
                  {item.itemName}
                </h3>
                <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300 line-clamp-2 flex-1">
                  {item.description}
                </p>

                <div className="mt-4 space-y-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <p className="flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-electric-500" /> {item.foundLocation}
                  </p>
                  <p className="flex items-center gap-1.5">
                    <Building2 className="h-3.5 w-3.5 text-cyanaccent-500" /> {item.institutionId?.name || 'Registered Institution'}
                  </p>
                  <p className="flex items-center gap-1.5">
                    <Calendar className="h-3.5 w-3.5 text-slate-400" /> Found {formatDate(item.foundDate)}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex gap-2">
                  <button
                    onClick={() => openClaimModal(item)}
                    className="btn-primary flex-1 py-2 text-xs"
                  >
                    <ShieldCheck className="h-3.5 w-3.5" /> Submit Claim
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="btn-secondary py-1.5 text-xs"
          >
            Previous
          </button>
          <span className="text-xs font-semibold text-slate-500">
            Page {page} of {pagination.totalPages}
          </span>
          <button
            disabled={page >= pagination.totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="btn-secondary py-1.5 text-xs"
          >
            Next
          </button>
        </div>
      )}

      <Modal
        open={Boolean(claimItem)}
        onClose={() => setClaimItem(null)}
        title="Submit Ownership Claim"
        subtitle={claimItem ? `${claimItem.itemName} (${claimItem.itemCode}) — Answers are confidential.` : ''}
      >
        <form onSubmit={submitClaim} className="space-y-4">
          <div>
            <label className="label-text">Why does this item belong to you? *</label>
            <textarea
              required
              minLength={10}
              rows={3}
              className="input-field"
              value={ownershipStatement}
              onChange={(e) => setOwnershipStatement(e.target.value)}
              placeholder="Explain where and when you lost it, plus proof of ownership..."
            />
          </div>

          <div className="space-y-3 rounded-xl bg-slate-50 dark:bg-navy-950/60 p-4 border border-slate-200/70 dark:border-slate-800">
            <p className="text-xs font-bold uppercase tracking-wider text-electric-600 dark:text-cyanaccent-400">
              Private Verification Questions (Only visible to authorised staff)
            </p>
            {answers.map((a, idx) => (
              <div key={idx}>
                <label className="mb-1 block text-xs font-semibold text-navy-900 dark:text-slate-200">
                  {a.question}
                </label>
                <input
                  required
                  className="input-field"
                  value={a.answer}
                  onChange={(e) =>
                    setAnswers((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, answer: e.target.value } : item))
                    )
                  }
                  placeholder="Enter your confidential answer..."
                />
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setClaimItem(null)} className="btn-secondary">
              Cancel
            </button>
            <button disabled={submitting} type="submit" className="btn-primary">
              {submitting ? 'Submitting...' : 'Submit Claim'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );

  if (standalone) {
    return (
      <div className="min-h-screen bg-[#F4F7FB] dark:bg-[#051324] px-4 py-8">
        <div className="mx-auto max-w-7xl space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-extrabold text-navy-900 dark:text-white">Browse Found Items</h1>
              <p className="text-sm text-slate-500">Public listings across approved ReClaim 360 institutions.</p>
            </div>
            <Link to={user ? '/dashboard' : '/login'} className="btn-primary">
              {user ? 'Go to Dashboard' : 'Login to Claim'}
            </Link>
          </div>
          {content}
        </div>
      </div>
    );
  }

  return content;
}
