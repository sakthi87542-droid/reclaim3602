import { useEffect, useState } from 'react';
import {
  Users,
  Building2,
  FileQuestion,
  Package,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Clock,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { api } from '../../lib/api';
import { StatCard } from '../../components/ui/StatCard';
import { useNotifications } from '../../context/SocketContext';

const COLORS = ['#2563EB', '#06B6D4', '#0A2540', '#10B981', '#F59E0B', '#8B5CF6', '#EC4899'];

export function AdminOverviewPage() {
  const { lastUpdate } = useNotifications();
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get('/dashboard/admin/overview').then((res) => setData(res.data)).catch(() => {});
  }, [lastUpdate]);

  const s = data?.stats || {};
  const charts = data?.charts || { monthlyTrends: [], categoryDistribution: [], institutionPerformance: [], claimStatuses: [] };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Registered Users" value={s.totalUsers ?? 0} icon={Users} accent="blue" />
        <StatCard title="Institutions" value={s.totalInstitutions ?? 0} icon={Building2} accent="navy" />
        <StatCard title="Lost Reports" value={s.totalLost ?? 0} icon={FileQuestion} accent="amber" />
        <StatCard title="Found Reports" value={s.totalFound ?? 0} icon={Package} accent="cyan" />
        <StatCard title="Total Claims" value={s.totalClaims ?? 0} icon={ShieldCheck} accent="blue" />
        <StatCard title="Successful Recoveries" value={s.successfulRecoveries ?? 0} icon={CheckCircle2} accent="emerald" />
        <StatCard title="Pending Approvals" value={s.pendingApprovals ?? 0} icon={Clock} accent="amber" />
        <StatCard title="Suspicious Risk Alerts" value={s.suspiciousAlerts ?? 0} icon={AlertTriangle} accent="rose" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="panel-card p-6">
          <h3 className="text-sm font-extrabold text-navy-900 dark:text-white mb-4">
            Monthly Lost vs Found vs Recovered
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.monthlyTrends}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                <XAxis dataKey="month" fontSize={12} />
                <YAxis allowDecimals={false} fontSize={12} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="lost" name="Lost" fill="#F59E0B" radius={[4, 4, 0, 0]} />
                <Bar dataKey="found" name="Found" fill="#2563EB" radius={[4, 4, 0, 0]} />
                <Bar dataKey="recovered" name="Recovered" fill="#10B981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="panel-card p-6">
          <h3 className="text-sm font-extrabold text-navy-900 dark:text-white mb-4">
            Item Category Distribution
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={charts.categoryDistribution}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={52}
                  outerRadius={88}
                  paddingAngle={3}
                >
                  {charts.categoryDistribution.map((_, idx) => (
                    <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="panel-card p-6 lg:col-span-2">
          <h3 className="text-sm font-extrabold text-navy-900 dark:text-white mb-4">
            Institution Performance (Found vs Recovered)
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.institutionPerformance}>
                <CartesianGrid strokeDasharray="3 3" strokeOpacity={0.2} />
                <XAxis dataKey="name" fontSize={12} />
                <YAxis allowDecimals={false} fontSize={12} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="found" name="Found Items" fill="#0A2540" radius={[4, 4, 0, 0]} />
                <Bar dataKey="recovered" name="Recovered" fill="#06B6D4" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
