import type { Alert } from '@bfm/shared';
import { Link } from 'react-router';
import { formatDateTime, formatLimit, formatMetric, METRICS } from '../lib/format';
import { StatusBadge } from './StatusBadge';

interface AlertTableProps {
  label: string;
  alerts: Alert[];
  /** The alert that is being acknowledged right now */
  pendingId?: number;
  onAcknowledge: (alert: Alert) => void;
}

export function AlertTable({ label, alerts, pendingId, onAcknowledge }: AlertTableProps) {
  return (
    <div className="table-scroll" tabIndex={0} role="region" aria-label={label}>
      <table>
        <thead>
          <tr>
            <th scope="col">Severity</th>
            <th scope="col">Battery</th>
            <th scope="col">What happened</th>
            <th scope="col">Opened</th>
            <th scope="col">State</th>
          </tr>
        </thead>
        <tbody>
          {alerts.map((alert) => (
            <tr key={alert.id}>
              <td>
                <StatusBadge status={alert.severity} />
              </td>
              <th scope="row">
                <Link to={`/batteries/${alert.batteryId}`}>{alert.batteryId}</Link>
                <span className="secondary">{alert.site}</span>
              </th>
              <td>
                {METRICS[alert.metric].label} {formatMetric(alert.metric, alert.value)}
                <span className="secondary">
                  Limit {formatLimit(alert.metric, alert.threshold)}
                </span>
              </td>
              <td>
                <time dateTime={alert.openedAt}>{formatDateTime(alert.openedAt)}</time>
              </td>
              <td>
                {alert.state === 'active' && (
                  <button
                    type="button"
                    className="button"
                    disabled={pendingId === alert.id}
                    onClick={() => onAcknowledge(alert)}
                  >
                    Acknowledge
                    <span className="visually-hidden">
                      {' '}
                      {METRICS[alert.metric].label} alert for {alert.batteryId}
                    </span>
                  </button>
                )}
                {alert.state === 'acknowledged' && (
                  <>Acknowledged {formatDateTime(alert.acknowledgedAt!)}</>
                )}
                {alert.state === 'resolved' && <>Resolved {formatDateTime(alert.resolvedAt!)}</>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
