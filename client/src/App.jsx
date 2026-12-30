import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import {
  LayoutDashboard,
  FileQuestion,
  PackagePlus,
  Search,
  Sparkles,
  ShieldCheck,
  Link2,
  Bell,
  User,
  Package,
  ArrowLeftRight,
  QrCode,
  Users,
  Building2,
  FileText,
} from 'lucide-react';
import { useAuth } from './context/AuthContext';
import { DashboardLayout } from './components/layout/DashboardLayout';

import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';

import { ReportItemPage } from './pages/shared/ReportItemPage';
import { BrowseItemsPage } from './pages/shared/BrowseItemsPage';
import { MatchesPage } from './pages/shared/MatchesPage';
import { ClaimsPage } from './pages/shared/ClaimsPage';
import { CustodyPage } from './pages/shared/CustodyPage';
import { NotificationsPage } from './pages/shared/NotificationsPage';
import { ProfilePage } from './pages/shared/ProfilePage';

import { UserOverviewPage } from './pages/user/UserOverviewPage';
import { StaffOverviewPage } from './pages/staff/StaffOverviewPage';
import { StaffInventoryPage } from './pages/staff/StaffInventoryPage';
import { TransfersPage } from './pages/staff/TransfersPage';
import { QRVerifyPage } from './pages/staff/QRVerifyPage';

import { AdminOverviewPage } from './pages/admin/AdminOverviewPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { AdminInstitutionsPage } from './pages/admin/AdminInstitutionsPage';
import { AdminAuditLogsPage } from './pages/admin/AdminAuditLogsPage';

const userNav = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/dashboard/report-lost', label: 'Report Lost Item', icon: FileQuestion },
  { to: '/dashboard/report-found', label: 'Report Found Item', icon: PackagePlus },
  { to: '/dashboard/browse', label: 'Browse Items', icon: Search },
  { to: '/dashboard/matches', label: 'AI Matches', icon: Sparkles },
  { to: '/dashboard/claims', label: 'My Claims', icon: ShieldCheck },
  { to: '/dashboard/tracking', label: 'Recovery Tracking', icon: Link2 },
  { to: '/dashboard/notifications', label: 'Notifications', icon: Bell },
  { to: '/dashboard/profile', label: 'Profile & Settings', icon: User },
];

const staffNav = [
  { to: '/staff', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/staff/items', label: 'Found Inventory', icon: Package },
  { to: '/staff/add-item', label: 'Add Found Item', icon: PackagePlus },
  { to: '/staff/claims', label: 'Claims Review', icon: ShieldCheck },
  { to: '/staff/matches', label: 'AI Suggestions', icon: Sparkles },
  { to: '/staff/custody', label: 'Custody Ledger', icon: Link2 },
  { to: '/staff/transfers', label: 'Transfer Requests', icon: ArrowLeftRight },
  { to: '/staff/qr-verify', label: 'QR Verification', icon: QrCode },
  { to: '/staff/notifications', label: 'Notifications', icon: Bell },
  { to: '/staff/profile', label: 'Profile', icon: User },
];

const adminNav = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: 'User Management', icon: Users },
  { to: '/admin/institutions', label: 'Institutions', icon: Building2 },
  { to: '/admin/claims', label: 'Claim Monitoring', icon: ShieldCheck },
  { to: '/admin/matches', label: 'AI Monitoring', icon: Sparkles },
  { to: '/admin/custody', label: 'Chain of Custody', icon: Link2 },
  { to: '/admin/transfers', label: 'Transfers', icon: ArrowLeftRight },
  { to: '/admin/audit-logs', label: 'Audit Logs', icon: FileText },
  { to: '/admin/notifications', label: 'Notifications', icon: Bell },
  { to: '/admin/profile', label: 'Profile', icon: User },
];

function ProtectedLayout({ allowedRoles, navItems, title }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F7FB] dark:bg-[#051324]">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-electric-500 border-t-transparent" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (!allowedRoles.includes(user.role)) {
    const fallback = user.role === 'admin' ? '/admin' : user.role === 'staff' ? '/staff' : '/dashboard';
    return <Navigate to={fallback} replace />;
  }
  return (
    <DashboardLayout navItems={navItems} title={title}>
      <Outlet />
    </DashboardLayout>
  );
}

export default function App() {
  return (
    <Routes>
      {/* Public */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/browse" element={<BrowseItemsPage standalone />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />

      {/* Normal User Dashboard */}
      <Route element={<ProtectedLayout allowedRoles={['user', 'admin']} navItems={userNav} title="User Portal" />}>
        <Route path="/dashboard" element={<UserOverviewPage />} />
        <Route path="/dashboard/report-lost" element={<ReportItemPage mode="lost" />} />
        <Route path="/dashboard/report-found" element={<ReportItemPage mode="found" />} />
        <Route path="/dashboard/browse" element={<BrowseItemsPage />} />
        <Route path="/dashboard/matches" element={<MatchesPage />} />
        <Route path="/dashboard/claims" element={<ClaimsPage />} />
        <Route path="/dashboard/tracking" element={<CustodyPage />} />
        <Route path="/dashboard/notifications" element={<NotificationsPage />} />
        <Route path="/dashboard/profile" element={<ProfilePage />} />
      </Route>

      {/* Institution Staff Dashboard */}
      <Route element={<ProtectedLayout allowedRoles={['staff', 'admin']} navItems={staffNav} title="Staff Operations" />}>
        <Route path="/staff" element={<StaffOverviewPage />} />
        <Route path="/staff/items" element={<StaffInventoryPage />} />
        <Route path="/staff/add-item" element={<ReportItemPage mode="found" />} />
        <Route path="/staff/claims" element={<ClaimsPage />} />
        <Route path="/staff/matches" element={<MatchesPage />} />
        <Route path="/staff/custody" element={<CustodyPage />} />
        <Route path="/staff/transfers" element={<TransfersPage />} />
        <Route path="/staff/qr-verify" element={<QRVerifyPage />} />
        <Route path="/staff/notifications" element={<NotificationsPage />} />
        <Route path="/staff/profile" element={<ProfilePage />} />
      </Route>

      {/* Central Admin Dashboard */}
      <Route element={<ProtectedLayout allowedRoles={['admin']} navItems={adminNav} title="Central Administration" />}>
        <Route path="/admin" element={<AdminOverviewPage />} />
        <Route path="/admin/users" element={<AdminUsersPage />} />
        <Route path="/admin/institutions" element={<AdminInstitutionsPage />} />
        <Route path="/admin/claims" element={<ClaimsPage />} />
        <Route path="/admin/matches" element={<MatchesPage />} />
        <Route path="/admin/custody" element={<CustodyPage />} />
        <Route path="/admin/transfers" element={<TransfersPage />} />
        <Route path="/admin/audit-logs" element={<AdminAuditLogsPage />} />
        <Route path="/admin/notifications" element={<NotificationsPage />} />
        <Route path="/admin/profile" element={<ProfilePage />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
