import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../../lib/api';
import { Badge } from '../../components/ui/Badge';
import { formatDate } from '../../lib/constants';

export function StaffInventoryPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadItems = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/items/found', { params: { scope: 'institution', limit: 50 } });
      setItems(data.items || []);
    } catch {
      toast.error('Failed to load inventory.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadItems();
  }, []);

  const acceptIntoCustody = async (id) => {
    try {
      await api.patch(`/items/found/${id}`, { status: 'in_custody' });
      toast.success('Item accepted into custody and logged on ledger!');
      loadItems();
    } catch {
      toast.error('Update failed.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-navy-900 dark:text-white">Found Property Inventory</h2>
          <p className="text-xs text-slate-500">Manage intake status, storage locations, and custody readiness.</p>
        </div>
        <Link to="/staff/add-item" className="btn-primary text-xs">
          <Plus className="h-4 w-4" /> Register Found Item
        </Link>
      </div>

      <div className="panel-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 dark:bg-navy-950/60 text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3">Item ID</th>
                <th className="px-5 py-3">Name & Category</th>
                <th className="px-5 py-3">Storage</th>
                <th className="px-5 py-3">Date Found</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr><td colSpan={6} className="p-8 text-center text-xs text-slate-400">Loading...</td></tr>
              ) : items.length === 0 ? (
                <tr><td colSpan={6} className="p-8 text-center text-xs text-slate-500">No items found.</td></tr>
              ) : (
                items.map((item) => (
                  <tr key={item._id}>
                    <td className="px-5 py-3.5 font-mono text-xs font-bold">{item.itemCode}</td>
                    <td className="px-5 py-3.5 text-xs">
                      <p className="font-semibold text-navy-900 dark:text-white">{item.itemName}</p>
                      <p className="text-slate-400">{item.category}</p>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600 dark:text-slate-300">{item.storageLocation}</td>
                    <td className="px-5 py-3.5 text-xs text-slate-500">{formatDate(item.foundDate)}</td>
                    <td className="px-5 py-3.5"><Badge status={item.status} /></td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap space-x-2">
                      {item.status === 'reported' && (
                        <button
                          onClick={() => acceptIntoCustody(item._id)}
                          className="btn-primary py-1 px-2.5 text-xs"
                        >
                          Accept Intake
                        </button>
                      )}
                      <Link
                        to="/staff/custody"
                        className="btn-secondary py-1 px-2.5 text-xs"
                      >
                        Custody
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
