import type { BatteryDetail, HistoryRange, Metric } from '@bfm/shared';
import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useAlerts, useBattery, useHistory } from '../api/queries';
import { ChoiceGroup } from '../components/ChoiceGroup';
import { MetricPanel } from '../components/MetricPanel';
import { PageHeading } from '../components/PageHeading';
import { EmptyMessage, ErrorMessage, PageLoading } from '../components/StateMessages';
import { StatusBadge } from '../components/StatusBadge';
import { formatDate, formatLimit, formatTimeWithSeconds, METRICS } from '../lib/format';

const RANGES: { value: HistoryRange; label: string }[] = [
  { value: '1h', label: '1 hour' },
  { value: '6h', label: '6 hours' },
  { value: '24h', label: '24 hours' },
];

/** The router's lazy loading looks for an export with exactly this name. */
export function Component() {
  const { id = '' } = useParams();
  const { data: battery, error, refetch } = useBattery(id);

  return (
    <>
      <Link className="back-link" to="/">
        ← All batteries
      </Link>
      <PageHeading title={id}>{battery && <StatusBadge status={battery.status} />}</PageHeading>
      {battery ? (
        <Battery battery={battery} />
      ) : error ? (
        <ErrorMessage title="Could not load this battery" error={error} onRetry={() => refetch()} />
      ) : (
        <PageLoading label="Loading battery" />
      )}
    </>
  );
}

function Battery({ battery }: { battery: BatteryDetail }) {
  const [range, setRange] = useState<HistoryRange>('1h');

  return (
    <>
      <dl className="facts">
        <Fact term="Site" value={battery.site} />
        <Fact term="Model" value={battery.model} />
        <Fact term="Capacity" value={`${battery.capacityKwh} kWh`} />
        <Fact term="Installed" value={formatDate(battery.installedOn)} />
        <Fact
          term="Last reading"
          value={battery.latest ? formatTimeWithSeconds(battery.latest.recordedAt) : 'None yet'}
        />
      </dl>
      <OpenAlerts batteryId={battery.id} />
      <ChoiceGroup
        legend="Time range"
        name="range"
        options={RANGES}
        value={range}
        onChange={setRange}
      />
      <Charts battery={battery} range={range} />
    </>
  );
}

function Fact({ term, value }: { term: string; value: string }) {
  return (
    <div>
      <dt>{term}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function OpenAlerts({ batteryId }: { batteryId: string }) {
  const alerts = useAlerts({ batteryId }).data?.filter(({ state }) => state !== 'resolved') ?? [];
  if (alerts.length === 0) return null;

  return (
    <ul className="open-alerts" aria-label="Open alerts">
      {alerts.map((alert) => (
        <li key={alert.id}>
          <StatusBadge status={alert.severity} />
          {METRICS[alert.metric].label} crossed {formatLimit(alert.metric, alert.threshold)}
          {alert.state === 'acknowledged' ? ' (acknowledged)' : <Link to="/alerts">Review</Link>}
        </li>
      ))}
    </ul>
  );
}

function Charts({ battery, range }: { battery: BatteryDetail; range: HistoryRange }) {
  const { data: history, error, refetch, isPlaceholderData } = useHistory(battery.id, range);

  if (!history) {
    return error ? (
      <ErrorMessage title="Could not load the history" error={error} onRetry={() => refetch()} />
    ) : (
      <PageLoading label="Loading history" />
    );
  }

  const latest = battery.latest && { ...battery.latest, time: battery.latest.recordedAt };
  if (history.points.length === 0 && !latest) {
    return <EmptyMessage title="No readings in this time range" />;
  }

  return (
    <div className="panels" aria-busy={isPlaceholderData}>
      {(Object.keys(METRICS) as Metric[]).map((metric) => (
        <MetricPanel
          key={metric}
          metric={metric}
          history={history}
          latest={latest}
          threshold={battery.thresholds[metric]}
        />
      ))}
    </div>
  );
}
