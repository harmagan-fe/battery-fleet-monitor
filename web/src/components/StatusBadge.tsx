import type { BatteryStatus } from '@bfm/shared';

const LABELS: Record<BatteryStatus, string> = {
  normal: 'Normal',
  warning: 'Warning',
  critical: 'Critical',
};

/** A different shape for each status, so it can be read without seeing the color. */
export function StatusIcon({ status }: { status: BatteryStatus }) {
  return (
    <svg className={`status-icon status-icon--${status}`} viewBox="0 0 16 16" aria-hidden="true">
      {status === 'normal' && <path className="mark" d="M3.5 8.5 6.5 11.5 12.5 5" />}
      {status === 'warning' && (
        <>
          <path className="shape" d="M8 1.5 15.2 14H.8Z" />
          <path className="mark" d="M8 6v3.5M8 11.8v.2" />
        </>
      )}
      {status === 'critical' && (
        <>
          <path className="shape" d="M5 1h6l4 4v6l-4 4H5l-4-4V5Z" />
          <path className="mark" d="m5.5 5.5 5 5m0-5-5 5" />
        </>
      )}
    </svg>
  );
}

export function StatusBadge({ status }: { status: BatteryStatus }) {
  return (
    <span className={`badge badge--${status}`}>
      <StatusIcon status={status} />
      {LABELS[status]}
    </span>
  );
}
