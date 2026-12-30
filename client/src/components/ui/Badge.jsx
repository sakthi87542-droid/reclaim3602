import { STATUS_STYLES, formatLabel } from '../../lib/constants';

export function Badge({ status, label, className = '' }) {
  const style = STATUS_STYLES[status] || STATUS_STYLES.reported;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap ${style} ${className}`}
    >
      {label || formatLabel(status)}
    </span>
  );
}
