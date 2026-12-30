import { ShieldCheck } from 'lucide-react';

export function Logo({ light = false, size = 'md' }) {
  const iconSize = size === 'sm' ? 'h-8 w-8' : 'h-9 w-9';
  const textSize = size === 'sm' ? 'text-lg' : 'text-xl';
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className={`${iconSize} flex items-center justify-center rounded-xl bg-gradient-to-br from-navy-900 via-electric-500 to-cyanaccent-500 text-white shadow-sm`}
      >
        <ShieldCheck className="h-5 w-5" />
      </div>
      <div className="flex flex-col leading-none">
        <span
          className={`${textSize} font-extrabold tracking-tight ${
            light ? 'text-white' : 'text-navy-900 dark:text-white'
          }`}
        >
          ReClaim <span className="text-electric-500 dark:text-cyanaccent-400">360</span>
        </span>
      </div>
    </div>
  );
}
