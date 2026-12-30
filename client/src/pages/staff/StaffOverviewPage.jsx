import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Package,
  ShieldCheck,
  Clock,
  CheckCircle2,
  ArrowLeftRight,
  QrCode,
} from 'lucide-react';
import { api } from '../../lib/api';
import { StatCard } from '../../components/ui/StatCard';
import { useNotifications } from '../../context/SocketContext';

export function StaffOverviewPage() {
  const { lastUpdate } = useNotifications();
  const [stats, setStats] = useState({
    totalFoundItems: 0,
    itemsInCustody: 0,
    pendingClaims: 0,
    approvedClaims: 0,
    pendingTransfers: 0,
    completedRecoveries: 0,
  });

  useEffect(() => {
    api.get('/dashboard/staff/stats').then((r) => setStats(r.data)).catch(() => {});
  }, [lastUpdate]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard title="Total Found Items" value={stats.totalFoundItems} icon={Package} accent="blue" />
        <StatCard title="Items in Custody" value={stats.itemsInCustody} icon={ShieldCheck} accent="navy" />
        <StatCard title="Pending Claims" value={stats.pendingClaims} icon={Clock} accent="amber" />
        <StatCard title="Approved Claims" value={stats.approvedClaims} icon={QrCode} accent="cyan" />
        <StatCard title="Pending Transfers" value={stats.pendingTransfers} icon={ArrowLeftRight} accent="rose" />
        <StatCard title="Completed Recoveries" value={stats.completedRecoveries} icon={CheckCircle2} accent="emerald" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { to: '/staff/add-item', title: 'Register Found Item', desc: 'Log new discovery & start custody trail' },
          { to: '/staff/claims', title: 'Review Claims', desc: 'Inspect private verification answers' },
          { to: '/staff/custody', title: 'Custody Ledger', desc: 'Log append-only internal transfers' },
          { to: '/staff/qr-verify', title: 'Verify QR Handover', desc: 'Validate one-time pickup tokens' },
        ].map((card) => (
          <Link key={card.to} to={card.to} className="panel-card p-5 hover:border-electric-400 transition">
            <h3 className="text-sm font-bold text-navy-900 dark:text-white">{card.title}</h3>
            <p className="mt-1 text-xs text-slate-500">{card.desc}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
