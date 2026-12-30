import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Sparkles,
  ShieldCheck,
  QrCode,
  Building2,
  ArrowRight,
  Menu,
  X,
  Moon,
  Sun,
  Search,
  FileSearch,
  Link2,
  AlertTriangle,
  Bell,
  CheckCircle2,
  Upload,
  Lock,
  ArrowLeftRight,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Logo } from '../components/ui/Logo';
import { Modal } from '../components/ui/Modal';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { INSTITUTION_TYPES } from '../lib/constants';

export function LandingPage() {
  const { dark, toggleTheme } = useTheme();
  const { user } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [stats, setStats] = useState({
    totalItemsReported: 0,
    itemsRecovered: 0,
    registeredInstitutions: 0,
    activeUsers: 0,
  });
  const [instModalOpen, setInstModalOpen] = useState(false);
  const [instForm, setInstForm] = useState({
    name: '',
    type: 'university',
    address: '',
    city: '',
    contactEmail: '',
    contactNumber: '',
    description: '',
  });
  const [contactForm, setContactForm] = useState({
    name: '',
    email: '',
    organization: '',
    message: '',
  });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api
      .get('/public/stats')
      .then((res) => setStats(res.data))
      .catch(() => {});
  }, []);

  const dashboardHome =
    user?.role === 'admin' ? '/admin' : user?.role === 'staff' ? '/staff' : '/dashboard';

  const handleInstSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/public/institutions/register', instForm);
      toast.success('Institution registration request submitted!');
      setInstModalOpen(false);
      setInstForm({
        name: '',
        type: 'university',
        address: '',
        city: '',
        contactEmail: '',
        contactNumber: '',
        description: '',
      });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleContactSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/public/contact', contactForm);
      toast.success('Message sent! Our team will reach out shortly.');
      setContactForm({ name: '', email: '', organization: '', message: '' });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not send message.');
    } finally {
      setSubmitting(false);
    }
  };

  const steps = [
    {
      num: '01',
      title: 'REPORT',
      desc: 'Users report lost or found belongings with photographs, categories, dates, and locations.',
      icon: Upload,
    },
    {
      num: '02',
      title: 'MATCH',
      desc: 'Google Gemini AI analyses reports and attributes to recommend potential matches.',
      icon: Sparkles,
    },
    {
      num: '03',
      title: 'VERIFY',
      desc: 'Owners submit confidential claims answered with private identifying questions.',
      icon: ShieldCheck,
    },
    {
      num: '04',
      title: 'RECOVER',
      desc: 'Authorised staff complete secure handovers using a one-time QR collection code.',
      icon: QrCode,
    },
  ];

  const features = [
    {
      title: 'AI-Powered Image Matching',
      desc: 'Gemini vision and attribute analysis compares photos and visual cues across reports.',
      icon: Sparkles,
    },
    {
      title: 'Intelligent Description Matching',
      desc: 'Semantic text matching detects overlapping brand, colour, location, and context details.',
      icon: FileSearch,
    },
    {
      title: 'Secure Ownership Verification',
      desc: 'Private verification questions and supporting evidence stay hidden from public listings.',
      icon: Lock,
    },
    {
      title: 'Digital Chain of Custody',
      desc: 'Append-only, hash-chained audit history tracks every handoff from discovery to return.',
      icon: Link2,
    },
    {
      title: 'Institution-to-Institution Transfer',
      desc: 'Coordinate verified transfers across campuses, transit hubs, and corporate offices.',
      icon: ArrowLeftRight,
    },
    {
      title: 'QR-Based Secure Handover',
      desc: 'One-time expiring collection tokens prevent reuse and expose zero private user data.',
      icon: QrCode,
    },
    {
      title: 'Fraud Detection Indicators',
      desc: 'Rule-based risk signals flag unusual claim velocity for human staff review.',
      icon: AlertTriangle,
    },
    {
      title: 'Real-Time Notifications',
      desc: 'Instant Socket.io alerts for AI matches, claim decisions, custody updates, and QR codes.',
      icon: Bell,
    },
  ];

  return (
    <div className="min-h-screen bg-[#F4F7FB] dark:bg-[#051324] text-navy-900 dark:text-slate-100">
      {/* Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/70 dark:border-slate-800/80 bg-white/85 dark:bg-navy-950/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/">
            <Logo />
          </Link>

          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
            <a href="#home" className="hover:text-electric-600 dark:hover:text-cyanaccent-400">Home</a>
            <a href="#how-it-works" className="hover:text-electric-600 dark:hover:text-cyanaccent-400">How It Works</a>
            <a href="#features" className="hover:text-electric-600 dark:hover:text-cyanaccent-400">Features</a>
            <a href="#institutions" className="hover:text-electric-600 dark:hover:text-cyanaccent-400">Institutions</a>
            <a href="#about" className="hover:text-electric-600 dark:hover:text-cyanaccent-400">About</a>
            <a href="#contact" className="hover:text-electric-600 dark:hover:text-cyanaccent-400">Contact</a>
          </nav>

          <div className="hidden lg:flex items-center gap-2.5">
            <button
              onClick={toggleTheme}
              className="rounded-xl border border-slate-200 dark:border-slate-700 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-navy-900"
              aria-label="Toggle theme"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            {user ? (
              <Link to={dashboardHome} className="btn-primary">
                Open Dashboard <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn-secondary">Login</Link>
                <Link to="/register" className="btn-primary">Get Started</Link>
              </>
            )}
          </div>

          <button
            onClick={() => setMenuOpen((o) => !o)}
            className="rounded-lg p-2 text-slate-600 dark:text-slate-300 lg:hidden"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile menu */}
        {menuOpen && (
          <div className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-navy-950 px-4 py-4 space-y-3 lg:hidden">
            {['Home', 'How It Works', 'Features', 'Institutions', 'About', 'Contact'].map((l) => (
              <a
                key={l}
                href={`#${l.toLowerCase().replace(/\s+/g, '-')}`}
                onClick={() => setMenuOpen(false)}
                className="block py-1.5 text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                {l}
              </a>
            ))}
            <div className="flex flex-col gap-2 pt-2">
              {user ? (
                <Link to={dashboardHome} className="btn-primary w-full">Open Dashboard</Link>
              ) : (
                <>
                  <Link to="/login" className="btn-secondary w-full">Login</Link>
                  <Link to="/register" className="btn-primary w-full">Get Started</Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section id="home" className="relative overflow-hidden py-16 sm:py-24">
        <div className="pointer-events-none absolute -top-24 right-0 h-96 w-96 rounded-full bg-electric-500/10 blur-3xl" />
        <div className="pointer-events-none absolute bottom-0 left-0 h-80 w-80 rounded-full bg-cyanaccent-500/10 blur-3xl" />

        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="lg:col-span-7"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-electric-500/20 bg-white/80 dark:bg-navy-900/80 px-3.5 py-1.5 text-xs font-semibold text-electric-600 dark:text-cyanaccent-400 shadow-sm">
              <Sparkles className="h-3.5 w-3.5" />
              AI-Powered Lost Property Chain-of-Custody Network
            </div>
            <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-navy-900 dark:text-white sm:text-5xl lg:text-6xl leading-[1.1]">
              Lost Something?{' '}
              <span className="bg-gradient-to-r from-electric-500 to-cyanaccent-500 bg-clip-text text-transparent">
                Let&apos;s Bring It Back.
              </span>
            </h1>
            <p className="mt-5 max-w-2xl text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed">
              An intelligent lost-and-found network connecting belongings with their rightful owners through AI-powered matching, secure verification, and transparent digital tracking.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to={user ? '/dashboard/report-lost' : '/register'} className="btn-primary px-6 py-3">
                Report Lost Item
              </Link>
              <Link to={user ? '/dashboard/report-found' : '/register'} className="btn-navy px-6 py-3">
                Report Found Item
              </Link>
              <Link to={user ? '/dashboard/browse' : '/browse'} className="btn-secondary px-6 py-3">
                <Search className="h-4 w-4" /> Explore Platform
              </Link>
            </div>
          </motion.div>

          {/* Hero Visual Journey Card */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.55, delay: 0.1 }}
            className="lg:col-span-5"
          >
            <div className="glass-card p-6 sm:p-7 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Live Recovery Journey
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  Audit Verified
                </span>
              </div>

              {[
                { label: 'Item Discovered & Tagged', sub: 'Central Library 2nd Floor · 17:10', icon: Upload, done: true },
                { label: 'AI Match Recommended', sub: '92% attribute & description match', icon: Sparkles, done: true },
                { label: 'Ownership Verified', sub: 'Private security Q&A approved by staff', icon: ShieldCheck, done: true },
                { label: 'QR Handover Complete', sub: 'One-time token invalidated on pickup', icon: CheckCircle2, done: true },
              ].map((step, i) => {
                const Icon = step.icon;
                return (
                  <div
                    key={step.label}
                    className="flex items-center gap-3.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-navy-950/50 p-3.5"
                  >
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white ${
                        i === 3
                          ? 'bg-emerald-500'
                          : i === 1
                          ? 'bg-gradient-to-br from-electric-500 to-cyanaccent-500'
                          : 'bg-navy-900 dark:bg-electric-600'
                      }`}
                    >
                      <Icon className="h-4.5 w-4.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-navy-900 dark:text-white">{step.label}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{step.sub}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>
        </div>
      </section>

      {/* Dynamic Statistics */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-16">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[
            { label: 'Total Items Reported', value: stats.totalItemsReported },
            { label: 'Items Recovered', value: stats.itemsRecovered },
            { label: 'Registered Institutions', value: stats.registeredInstitutions },
            { label: 'Active Users', value: stats.activeUsers },
          ].map((s) => (
            <div key={s.label} className="panel-card p-6 text-center">
              <p className="text-3xl sm:text-4xl font-extrabold text-electric-600 dark:text-cyanaccent-400">
                {s.value}
              </p>
              <p className="mt-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                {s.label}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="bg-white dark:bg-navy-950/60 py-20 border-y border-slate-200/70 dark:border-slate-800">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto">
            <span className="text-xs font-bold uppercase tracking-widest text-electric-600 dark:text-cyanaccent-400">
              How It Works
            </span>
            <h2 className="mt-2 text-3xl font-extrabold text-navy-900 dark:text-white sm:text-4xl">
              Four Simple Steps to Safe Recovery
            </h2>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((step) => {
              const Icon = step.icon;
              return (
                <div key={step.num} className="panel-card p-6 hover:-translate-y-1 transition-all hover:shadow-soft">
                  <div className="flex items-center justify-between">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-electric-500/10 text-electric-600 dark:text-cyanaccent-400">
                      <Icon className="h-6 w-6" />
                    </div>
                    <span className="text-2xl font-extrabold text-slate-200 dark:text-slate-700">{step.num}</span>
                  </div>
                  <h3 className="mt-5 text-base font-extrabold tracking-wide text-navy-900 dark:text-white">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{step.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Main Features */}
      <section id="features" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20">
        <div className="text-center max-w-2xl mx-auto">
          <span className="text-xs font-bold uppercase tracking-widest text-electric-600 dark:text-cyanaccent-400">
            Platform Capabilities
          </span>
          <h2 className="mt-2 text-3xl font-extrabold text-navy-900 dark:text-white sm:text-4xl">
            Built for Trust, Speed & Accountability
          </h2>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="panel-card p-5 hover:border-electric-400/50 transition-all">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-900 text-cyanaccent-400 dark:bg-electric-500/20">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-sm font-bold text-navy-900 dark:text-white">{f.title}</h3>
                <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Institutions Section */}
      <section id="institutions" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pb-20">
        <div className="rounded-3xl bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 p-8 sm:p-12 text-white shadow-2xl">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 items-center">
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-cyanaccent-400">
                <Building2 className="h-3.5 w-3.5" /> For Institutions & Organisations
              </div>
              <h2 className="mt-4 text-3xl font-extrabold sm:text-4xl">
                Modernise Lost Property Operations Across Every Campus & Hub
              </h2>
              <p className="mt-4 text-sm sm:text-base text-slate-300 leading-relaxed">
                Universities, colleges, corporate offices, hospitals, and transport hubs use ReClaim 360 to manage intake inventory, review confidential ownership claims, log tamper-evident custody transfers, and coordinate inter-institution handovers.
              </p>
              <button
                onClick={() => setInstModalOpen(true)}
                className="mt-7 inline-flex items-center gap-2 rounded-xl bg-cyanaccent-500 px-6 py-3 text-sm font-bold text-navy-950 hover:bg-cyanaccent-400 transition"
              >
                Register Your Institution <ArrowRight className="h-4 w-4" />
              </button>
            </div>
            <div className="lg:col-span-5 grid grid-cols-2 gap-4">
              {['Universities & Colleges', 'Corporate Offices', 'Transport Hubs', 'Public Venues'].map((t) => (
                <div key={t} className="rounded-2xl border border-white/10 bg-white/5 p-5 backdrop-blur">
                  <CheckCircle2 className="h-5 w-5 text-cyanaccent-400" />
                  <p className="mt-3 text-sm font-bold">{t}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* About & Contact */}
      <section id="about" className="bg-white dark:bg-navy-950/60 border-t border-slate-200/70 dark:border-slate-800 py-20">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="lg:col-span-5">
            <span className="text-xs font-bold uppercase tracking-widest text-electric-600 dark:text-cyanaccent-400">
              About ReClaim 360
            </span>
            <h2 className="mt-2 text-3xl font-extrabold text-navy-900 dark:text-white">
              Accountability From Discovery to Handover
            </h2>
            <p className="mt-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              ReClaim 360 replaces fragmented paper logbooks and unverified messaging threads with a unified, auditable digital network. Every custody event carries a server-generated timestamp, unique event ID, and SHA-256 hash link.
            </p>
            <div className="mt-6 space-y-2 text-sm text-slate-600 dark:text-slate-300">
              <p className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" /> AI recommends matches — humans verify ownership
              </p>
              <p className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Append-only digital chain of custody
              </p>
              <p className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" /> Multi-institution role-based access control
              </p>
            </div>
          </div>

          <div id="contact" className="lg:col-span-7">
            <form onSubmit={handleContactSubmit} className="panel-card p-6 sm:p-8 space-y-4">
              <h3 className="text-xl font-bold text-navy-900 dark:text-white">Contact Us</h3>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="label-text">Your Name</label>
                  <input
                    required
                    className="input-field"
                    value={contactForm.name}
                    onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
                    placeholder="Ananya Sharma"
                  />
                </div>
                <div>
                  <label className="label-text">Email</label>
                  <input
                    required
                    type="email"
                    className="input-field"
                    value={contactForm.email}
                    onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                    placeholder="you@institution.edu"
                  />
                </div>
              </div>
              <div>
                <label className="label-text">Institution / Organisation (Optional)</label>
                <input
                  className="input-field"
                  value={contactForm.organization}
                  onChange={(e) => setContactForm({ ...contactForm, organization: e.target.value })}
                  placeholder="National Institute of Technology"
                />
              </div>
              <div>
                <label className="label-text">Message</label>
                <textarea
                  required
                  rows={3}
                  className="input-field"
                  value={contactForm.message}
                  onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                  placeholder="Tell us how your campus or organisation plans to use ReClaim 360..."
                />
              </div>
              <button disabled={submitting} type="submit" className="btn-primary">
                Send Message
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* Final CTA */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-20 text-center">
        <h2 className="text-3xl font-extrabold text-navy-900 dark:text-white sm:text-4xl">
          Every Lost Item Deserves a Second Chance.
        </h2>
        <p className="mt-3 text-slate-600 dark:text-slate-300">
          Join the ReClaim 360 network and recover belongings faster with complete transparency.
        </p>
        <div className="mt-7">
          <Link to="/register" className="btn-primary px-8 py-3.5 text-base">
            Start Your Recovery Journey <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-navy-950 py-10">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-6 px-4 sm:flex-row sm:px-6 lg:px-8">
          <Logo size="sm" />
          <div className="flex flex-wrap justify-center gap-6 text-xs font-medium text-slate-500 dark:text-slate-400">
            <a href="#about" className="hover:text-electric-500">About ReClaim 360</a>
            <a href="#features" className="hover:text-electric-500">Features</a>
            <a href="#how-it-works" className="hover:text-electric-500">How It Works</a>
            <a href="#contact" className="hover:text-electric-500">Contact</a>
            <span className="cursor-default">Privacy Policy</span>
            <span className="cursor-default">Terms & Conditions</span>
          </div>
          <p className="text-xs text-slate-400">© {new Date().getFullYear()} ReClaim 360</p>
        </div>
      </footer>

      {/* Institution Registration Modal */}
      <Modal
        open={instModalOpen}
        onClose={() => setInstModalOpen(false)}
        title="Register Your Institution"
        subtitle="Applications are reviewed by the ReClaim 360 central administration team."
      >
        <form onSubmit={handleInstSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Institution Name</label>
              <input
                required
                className="input-field"
                value={instForm.name}
                onChange={(e) => setInstForm({ ...instForm, name: e.target.value })}
              />
            </div>
            <div>
              <label className="label-text">Institution Type</label>
              <select
                className="input-field"
                value={instForm.type}
                onChange={(e) => setInstForm({ ...instForm, type: e.target.value })}
              >
                {INSTITUTION_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Contact Email</label>
              <input
                required
                type="email"
                className="input-field"
                value={instForm.contactEmail}
                onChange={(e) => setInstForm({ ...instForm, contactEmail: e.target.value })}
              />
            </div>
            <div>
              <label className="label-text">Contact Number</label>
              <input
                required
                className="input-field"
                value={instForm.contactNumber}
                onChange={(e) => setInstForm({ ...instForm, contactNumber: e.target.value })}
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Address</label>
              <input
                required
                className="input-field"
                value={instForm.address}
                onChange={(e) => setInstForm({ ...instForm, address: e.target.value })}
              />
            </div>
            <div>
              <label className="label-text">City</label>
              <input
                className="input-field"
                value={instForm.city}
                onChange={(e) => setInstForm({ ...instForm, city: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="label-text">Description</label>
            <textarea
              rows={2}
              className="input-field"
              value={instForm.description}
              onChange={(e) => setInstForm({ ...instForm, description: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setInstModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button disabled={submitting} type="submit" className="btn-primary">
              Submit Application
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
