import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus } from 'lucide-react';
import toast from 'react-hot-toast';
import { Logo } from '../components/ui/Logo';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [institutions, setInstitutions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    role: 'user',
    institutionId: '',
  });

  useEffect(() => {
    api
      .get('/public/institutions')
      .then((res) => setInstitutions(res.data.institutions || []))
      .catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = { ...form };
      if (!payload.institutionId) delete payload.institutionId;
      const user = await register(payload);
      toast.success('Account created successfully!');
      navigate(user.role === 'staff' ? '/staff' : '/dashboard');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Registration failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F4F7FB] dark:bg-[#051324] px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <Link to="/" className="inline-block">
            <Logo />
          </Link>
          <h1 className="mt-5 text-2xl font-extrabold text-navy-900 dark:text-white">
            Create your account
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Start reporting, matching, and recovering belongings securely.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="panel-card p-6 sm:p-8 space-y-4">
          <div>
            <label className="label-text">Full Name</label>
            <input
              required
              className="input-field"
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              placeholder="Ananya Sharma"
            />
          </div>
          <div>
            <label className="label-text">Email Address</label>
            <input
              required
              type="email"
              className="input-field"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="you@example.com"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Phone Number</label>
              <input
                className="input-field"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+91 98000 00000"
              />
            </div>
            <div>
              <label className="label-text">Account Type</label>
              <select
                className="input-field"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
              >
                <option value="user">Normal User</option>
                <option value="staff">Institution Staff</option>
              </select>
            </div>
          </div>

          {form.role === 'staff' && (
            <div>
              <label className="label-text">Institution</label>
              <select
                required
                className="input-field"
                value={form.institutionId}
                onChange={(e) => setForm({ ...form, institutionId: e.target.value })}
              >
                <option value="">Select your institution...</option>
                {institutions.map((i) => (
                  <option key={i._id} value={i._id}>{i.name}</option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="label-text">Password</label>
            <input
              required
              minLength={6}
              type="password"
              className="input-field"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="Minimum 6 characters"
            />
          </div>

          <button type="submit" disabled={loading} className="btn-primary w-full py-3">
            <UserPlus className="h-4 w-4" />
            {loading ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <p className="text-center text-sm text-slate-500 dark:text-slate-400">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-electric-600 dark:text-cyanaccent-400 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
