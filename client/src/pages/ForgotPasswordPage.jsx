import { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Logo } from '../components/ui/Logo';
import { api } from '../lib/api';

export function ForgotPasswordPage() {
  const [step, setStep] = useState('request');
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleRequest = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post('/auth/forgot-password', { email });
      toast.success(data.message);
      if (data.devResetToken) setToken(data.devResetToken);
      setStep('reset');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Request failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { data } = await api.post('/auth/reset-password', { token, newPassword });
      toast.success(data.message);
      setStep('done');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Reset failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F4F7FB] dark:bg-[#051324] px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <Link to="/" className="inline-block"><Logo /></Link>
          <h1 className="mt-5 text-2xl font-extrabold text-navy-900 dark:text-white">Reset Password</h1>
        </div>
        <div className="panel-card p-6 sm:p-8">
          {step === 'request' && (
            <form onSubmit={handleRequest} className="space-y-4">
              <p className="text-xs text-slate-500">Enter your account email to generate a password reset token.</p>
              <div>
                <label className="label-text">Email</label>
                <input required type="email" className="input-field" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <button disabled={loading} className="btn-primary w-full">Send Reset Instructions</button>
            </form>
          )}
          {step === 'reset' && (
            <form onSubmit={handleReset} className="space-y-4">
              <div>
                <label className="label-text">Reset Token</label>
                <input required className="input-field font-mono text-xs" value={token} onChange={(e) => setToken(e.target.value)} />
              </div>
              <div>
                <label className="label-text">New Password</label>
                <input required minLength={6} type="password" className="input-field" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
              </div>
              <button disabled={loading} className="btn-primary w-full">Update Password</button>
            </form>
          )}
          {step === 'done' && (
            <div className="text-center space-y-4">
              <p className="text-sm font-semibold text-emerald-600">Your password has been updated.</p>
              <Link to="/login" className="btn-primary w-full">Return to Login</Link>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
