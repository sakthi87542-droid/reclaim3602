import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileQuestion,
  PackagePlus,
  Sparkles,
  Clock,
  CheckCircle2,
  ShieldCheck,
  ArrowRight,
} from 'lucide-react';
import { api } from '../../lib/api';
import { StatCard } from '../../components/ui/StatCard';
import { Badge } from '../../components/ui/Badge';
import { useNotifications } from '../../context/SocketContext';
import { formatDate } from '../../lib/constants';

export function UserOverviewPage() {
  const { lastUpdate } = useNotifications();
  const [stats, setStats] = useState({
    myLostReports: 0,
    myFoundReports: 0,
    potentialMatches: 0,
    pendingClaims: 0,
    approvedClaims: 0,
    recoveredItems: 0,
  });
  const [recentLost, setRecentLost] = useState([]);

  useEffect(() => {
    api.get('/dashboard/user/stats').then((r) => setStats(r.data)).catch(() => {});
    api.get('/items/lost').then((r) => setRecentLost((r.data.items || []).slice(0, 5))).catch(() => {});
  }, [lastUpdate]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard title="My Lost Reports" value={stats.myLostReports} icon={FileQuestion} accent="blue" />
        <StatCard title="My Found Reports" value={stats.myFoundReports} icon={PackagePlus} accent="cyan" />
        <StatCard title="Potential AI Matches" value={stats.potentialMatches} icon={Sparkles} accent="navy" />
        <StatCard title="Pending Claims" value={stats.pendingClaims} icon={Clock} accent="amber" />
        <StatCard title="Approved Claims" value={stats.approvedClaims} icon={ShieldCheck} accent="emerald" />
        <StatCard title="Recovered Items" value={stats.recoveredItems} icon={CheckCircle2} accent="emerald" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Link to="/dashboard/report-lost" className="panel-card p-6 flex items-center justify-between hover:border-electric-400 transition group">
          <div>
            <h3 className="text-base font-bold text-navy-900 dark:text-white">Lost Something?</h3>
            <p className="text-xs text-slate-500 mt-1">Submit a lost item report and activate AI matching alerts.</p>
          </div>
          <ArrowRight className="h-5 w-5 text-electric-500 group-hover:translate-x-1 transition" />
        </Link>
        <Link to="/dashboard/report-found" className="panel-card p-6 flex items-center justify-between hover:border-cyanaccent-400 transition group">
          <div>
            <h3 className="text-base font-bold text-navy-900 dark:text-white">Found Something?</h3>
            <p className="text-xs text-slate-500 mt-1">Log a found item into the secure digital chain-of-custody network.</p>
          </div>
          <ArrowRight className="h-5 w-5 text-cyanaccent-500 group-hover:translate-x-1 transition" />
        </Link>
      </div>

      <div className="panel-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-6 py-4">
          <h3 className="text-sm font-extrabold text-navy-900 dark:text-white">Recent Lost Reports</h3>
          <Link to="/dashboard/matches" className="text-xs font-semibold text-electric-600 hover:underline">
            View AI Matches →
          </Link>
        </div>
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {recentLost.length === 0 ? (
            <p className="p-8 text-center text-xs text-slate-500">You have not filed any lost item reports yet.</p>
          ) : (
            recentLost.map((item) => (
              <div key={item._id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
                <div>
                  <p className="text-sm font-bold text-navy-900 dark:text-white">{item.itemName}</p>
                  <p className="text-xs text-slate-500">
                    {item.category} · {item.lastSeenLocation} · {formatDate(item.lostDate)}
                  </p>
                </div>
                <Badge status={item.status} />
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
