import { useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { formatLabel } from '../../lib/constants';

export function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' });
  const [saving, setSaving] = useState(false);

  const saveProfile = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.patch('/auth/me', { fullName, phone });
      await refreshUser();
      toast.success('Profile updated!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Update failed.');
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.patch('/auth/change-password', passwords);
      setPasswords({ currentPassword: '', newPassword: '' });
      toast.success('Password updated successfully!');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not update password.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="panel-card p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
          <div>
            <h2 className="text-lg font-extrabold text-navy-900 dark:text-white">My Profile</h2>
            <p className="text-xs text-slate-500">{user?.email}</p>
          </div>
          <span className="rounded-full bg-electric-500/10 px-3 py-1 text-xs font-bold text-electric-600 dark:text-cyanaccent-400">
            {formatLabel(user?.role || 'user')}
          </span>
        </div>

        <form onSubmit={saveProfile} className="space-y-4">
          <div>
            <label className="label-text">Full Name</label>
            <input className="input-field" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
          </div>
          <div>
            <label className="label-text">Phone Number</label>
            <input className="input-field" value={phone} onChange={(e) => setPhone(e.target.value)} />
          </div>
          {user?.institutionId?.name && (
            <div>
              <label className="label-text">Assigned Institution</label>
              <input className="input-field opacity-70" disabled value={user.institutionId.name} />
            </div>
          )}
          <button disabled={saving} type="submit" className="btn-primary">Save Changes</button>
        </form>
      </div>

      <div className="panel-card p-6 space-y-4">
        <h3 className="text-base font-bold text-navy-900 dark:text-white">Security & Password</h3>
        <form onSubmit={changePassword} className="space-y-4">
          <div>
            <label className="label-text">Current Password</label>
            <input
              type="password"
              required
              className="input-field"
              value={passwords.currentPassword}
              onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
            />
          </div>
          <div>
            <label className="label-text">New Password</label>
            <input
              type="password"
              required
              minLength={6}
              className="input-field"
              value={passwords.newPassword}
              onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
            />
          </div>
          <button disabled={saving} type="submit" className="btn-navy">Update Password</button>
        </form>
      </div>
    </div>
  );
}
