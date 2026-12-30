import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { UploadCloud, X, CheckCircle2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../../lib/api';
import { ITEM_CATEGORIES } from '../../lib/constants';
import { useAuth } from '../../context/AuthContext';

export function ReportItemPage({ mode = 'lost' }) {
  const isLost = mode === 'lost';
  const navigate = useNavigate();
  const { user } = useAuth();
  const [institutions, setInstitutions] = useState([]);
  const [files, setFiles] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    itemName: '',
    category: 'Electronics',
    brand: '',
    colour: '',
    description: '',
    location: '',
    date: new Date().toISOString().split('T')[0],
    approximateTime: '',
    extraInfo: '',
    institutionId: user?.institutionId?._id || '',
    storageLocation: 'Security Office Intake Desk',
  });

  useEffect(() => {
    api
      .get('/public/institutions')
      .then((res) => {
        const list = res.data.institutions || [];
        setInstitutions(list);
        if (!isLost && !form.institutionId && list.length > 0) {
          setForm((f) => ({ ...f, institutionId: user?.institutionId?._id || list[0]._id }));
        }
      })
      .catch(() => {});
  }, [isLost]);

  const handleFileChange = (e) => {
    const selected = Array.from(e.target.files || []).slice(0, 5 - files.length);
    const nextFiles = [...files, ...selected];
    setFiles(nextFiles);
    setPreviews(nextFiles.map((f) => URL.createObjectURL(f)));
  };

  const removeFile = (index) => {
    const nextFiles = files.filter((_, i) => i !== index);
    setFiles(nextFiles);
    setPreviews(nextFiles.map((f) => URL.createObjectURL(f)));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('itemName', form.itemName);
      fd.append('category', form.category);
      fd.append('brand', form.brand);
      fd.append('colour', form.colour);
      fd.append('description', form.description);
      fd.append('approximateTime', form.approximateTime);
      if (form.institutionId) fd.append('institutionId', form.institutionId);

      if (isLost) {
        fd.append('lastSeenLocation', form.location);
        fd.append('lostDate', form.date);
        fd.append('identifyingInfo', form.extraInfo);
      } else {
        fd.append('foundLocation', form.location);
        fd.append('foundDate', form.date);
        fd.append('sensitiveDetails', form.extraInfo);
        fd.append('storageLocation', form.storageLocation);
      }

      files.forEach((file) => fd.append('images', file));

      const { data } = await api.post(isLost ? '/items/lost' : '/items/found', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      toast.success(
        isLost
          ? `Lost report submitted! ${data.matchCount > 0 ? `${data.matchCount} potential AI match(es) found.` : ''}`
          : `Found item logged in chain-of-custody! ${data.matchCount > 0 ? `${data.matchCount} potential match(es) notified.` : ''}`
      );

      if (user?.role === 'staff') navigate('/staff/items');
      else if (user?.role === 'admin') navigate('/admin');
      else navigate(isLost ? '/dashboard/matches' : '/dashboard/browse');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to submit report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto">
      <div className="panel-card p-6 sm:p-8">
        <div className="mb-6">
          <h2 className="text-xl font-extrabold text-navy-900 dark:text-white">
            {isLost ? 'Report a Lost Item' : 'Report a Found Item'}
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {isLost
              ? 'Provide accurate details so our AI matching engine can alert you when a similar item is found.'
              : 'Sensitive identifying details are kept private and never exposed on public listings.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Item Name *</label>
              <input
                required
                className="input-field"
                value={form.itemName}
                onChange={(e) => setForm({ ...form, itemName: e.target.value })}
                placeholder={isLost ? 'e.g. Silver MacBook Air M2' : 'e.g. Black Leather Wallet'}
              />
            </div>
            <div>
              <label className="label-text">Category *</label>
              <select
                className="input-field"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              >
                {ITEM_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Brand</label>
              <input
                className="input-field"
                value={form.brand}
                onChange={(e) => setForm({ ...form, brand: e.target.value })}
                placeholder="Apple, Sony, Wildcraft..."
              />
            </div>
            <div>
              <label className="label-text">Colour</label>
              <input
                className="input-field"
                value={form.colour}
                onChange={(e) => setForm({ ...form, colour: e.target.value })}
                placeholder="Black, Silver, Navy Blue..."
              />
            </div>
          </div>

          <div>
            <label className="label-text">Detailed Description *</label>
            <textarea
              required
              minLength={10}
              rows={3}
              className="input-field"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Describe visible features, condition, case, or context (do not expose confidential PINs/passwords)."
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="sm:col-span-1">
              <label className="label-text">{isLost ? 'Date Lost *' : 'Date Found *'}</label>
              <input
                required
                type="date"
                className="input-field"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
              />
            </div>
            <div>
              <label className="label-text">Approximate Time</label>
              <input
                type="time"
                className="input-field"
                value={form.approximateTime}
                onChange={(e) => setForm({ ...form, approximateTime: e.target.value })}
              />
            </div>
            <div>
              <label className="label-text">{isLost ? 'Institution (Optional)' : 'Institution *'}</label>
              <select
                required={!isLost}
                className="input-field"
                value={form.institutionId}
                onChange={(e) => setForm({ ...form, institutionId: e.target.value })}
              >
                {isLost && <option value="">Any / Unknown</option>}
                {institutions.map((inst) => (
                  <option key={inst._id} value={inst._id}>{inst.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">{isLost ? 'Last Seen Location *' : 'Found Location *'}</label>
              <input
                required
                className="input-field"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="Central Library 2nd Floor"
              />
            </div>
            {!isLost && (user?.role === 'staff' || user?.role === 'admin') && (
              <div>
                <label className="label-text">Storage Location</label>
                <input
                  className="input-field"
                  value={form.storageLocation}
                  onChange={(e) => setForm({ ...form, storageLocation: e.target.value })}
                  placeholder="Vault Shelf A3"
                />
              </div>
            )}
          </div>

          <div>
            <label className="label-text">
              {isLost ? 'Private Identifying Information (Hidden from public)' : 'Private Verification Details (Hidden from public)'}
            </label>
            <textarea
              rows={2}
              className="input-field"
              value={form.extraInfo}
              onChange={(e) => setForm({ ...form, extraInfo: e.target.value })}
              placeholder="Unique scratches, stickers, items stored inside, serial suffix..."
            />
          </div>

          {/* Image upload */}
          <div>
            <label className="label-text">Upload Photographs (Up to 5)</label>
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/60 dark:bg-navy-950/40 p-6 text-center transition hover:border-electric-500">
              <UploadCloud className="h-8 w-8 text-electric-500" />
              <span className="mt-2 text-sm font-semibold text-navy-900 dark:text-white">
                Click to select images
              </span>
              <span className="text-xs text-slate-400">JPEG, PNG, WEBP up to 5MB each</span>
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={handleFileChange}
              />
            </label>

            {previews.length > 0 && (
              <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-5">
                {previews.map((src, idx) => (
                  <div key={src} className="relative group aspect-square overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
                    <img src={src} alt="" className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => removeFile(idx)}
                      className="absolute right-1 top-1 rounded-full bg-rose-600 p-1 text-white shadow"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => navigate(-1)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={submitting} className="btn-primary px-6">
              <CheckCircle2 className="h-4 w-4" />
              {submitting ? 'Submitting...' : isLost ? 'Submit Lost Report' : 'Register Found Item'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
