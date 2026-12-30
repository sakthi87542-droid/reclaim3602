import {
  CheckCircle2,
  MapPin,
  Shield,
  UserCheck,
  Building2,
  Clock,
  Lock,
} from 'lucide-react';
import { formatDateTime } from '../../lib/constants';

export function CustodyTimeline({ events = [] }) {
  if (!events.length) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm text-slate-500">
        No chain-of-custody events recorded yet.
      </div>
    );
  }

  return (
    <div className="relative space-y-5 pl-6 before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-0.5 before:bg-gradient-to-b before:from-electric-500 before:via-cyanaccent-500 before:to-emerald-500">
      {events.map((ev, idx) => {
        const isLast = idx === events.length - 1;
        const isRecovered = ev.eventType === 'recovery_completed' || ev.eventType === 'handed_over';
        return (
          <div key={ev._id || ev.eventId} className="relative">
            <span
              className={`absolute -left-6 top-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white dark:border-navy-900 shadow-sm ${
                isRecovered
                  ? 'bg-emerald-500 text-white'
                  : isLast
                  ? 'bg-electric-500 text-white'
                  : 'bg-navy-900 text-cyanaccent-400'
              }`}
            >
              {isRecovered ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Shield className="h-3 w-3" />}
            </span>

            <div className="rounded-xl border border-slate-200/80 dark:border-slate-700/80 bg-white dark:bg-navy-950/60 p-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-bold text-navy-900 dark:text-white">{ev.eventTitle}</h4>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                  <Lock className="h-3 w-3" />
                  {ev.confirmationStatus === 'verified' ? 'Verified' : 'Confirmed'}
                </span>
              </div>

              <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300">{ev.transferReason}</p>

              <div className="mt-3 grid grid-cols-1 gap-2 text-xs text-slate-500 dark:text-slate-400 sm:grid-cols-2 lg:grid-cols-3">
                <span className="inline-flex items-center gap-1.5">
                  <Building2 className="h-3.5 w-3.5 text-electric-500" />
                  {ev.institutionName}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-cyanaccent-500" />
                  {ev.transferLocation}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-slate-400" />
                  {formatDateTime(ev.serverTimestamp || ev.createdAt)}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <UserCheck className="h-3.5 w-3.5 text-indigo-500" />
                  Staff: {ev.responsibleStaffName}
                </span>
                <span className="text-[11px] font-mono text-slate-400 sm:col-span-2 truncate">
                  ID: {ev.eventId} · Hash: {(ev.recordHash || '').slice(0, 14)}…
                </span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
