import type { BatteryStatus, BatterySummary } from '@bfm/shared';
import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useBatteries } from '../api/queries';
import { PageHeading } from '../components/PageHeading';
import { SearchField } from '../components/SearchField';
import { SortableHeader } from '../components/SortableHeader';
import { EmptyMessage, ErrorMessage, PageLoading } from '../components/StateMessages';
import { StatusBadge, StatusIcon } from '../components/StatusBadge';
import { applyFleetView, countByStatus, readFleetView } from '../lib/fleet-view';
import type { SortKey } from '../lib/fleet-view';
import { formatMetric } from '../lib/format';

const COLUMNS: { key: SortKey; label: string; numeric?: boolean }[] = [
  { key: 'id', label: 'Battery' },
  { key: 'site', label: 'Site' },
  { key: 'status', label: 'Status' },
  { key: 'soc', label: 'Charge', numeric: true },
  { key: 'temperature', label: 'Temperature', numeric: true },
  { key: 'voltage', label: 'Voltage', numeric: true },
  { key: 'soh', label: 'Health', numeric: true },
];

export function FleetPage() {
  const { data: batteries, error, refetch } = useBatteries();

  return (
    <>
      <PageHeading title="Fleet overview" />
      {batteries ? (
        <Fleet batteries={batteries} />
      ) : error ? (
        <ErrorMessage title="Could not load the fleet" error={error} onRetry={() => refetch()} />
      ) : (
        <PageLoading label="Loading batteries" />
      )}
    </>
  );
}

function Fleet({ batteries }: { batteries: BatterySummary[] }) {
  const [params, setParams] = useSearchParams();
  const view = useMemo(() => readFleetView(params), [params]);
  const visible = useMemo(() => applyFleetView(batteries, view), [batteries, view]);
  const sites = useMemo(() => [...new Set(batteries.map(({ site }) => site))].sort(), [batteries]);

  /** null removes the parameter from the URL */
  function updateParams(changes: Record<string, string | null>) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        for (const [name, value] of Object.entries(changes)) {
          if (value) next.set(name, value);
          else next.delete(name);
        }
        return next;
      },
      // Typing in the search box should not fill the browser history.
      { replace: true, preventScrollReset: true },
    );
  }

  function sortBy(key: SortKey) {
    const isReversing = view.sort === key && view.direction === 'asc';
    updateParams({ sort: key, dir: isReversing ? 'desc' : 'asc' });
  }

  return (
    <>
      <FleetSummary
        batteries={batteries}
        selected={view.status}
        onSelect={(status) => updateParams({ status })}
      />

      <div className="filters">
        <SearchField
          label="Search"
          placeholder="ID or model"
          value={view.search}
          onChange={(q) => updateParams({ q })}
        />
        <label>
          Site
          <select
            value={view.site ?? ''}
            onChange={(event) => updateParams({ site: event.target.value })}
          >
            <option value="">All sites</option>
            {sites.map((site) => (
              <option key={site}>{site}</option>
            ))}
          </select>
        </label>
        <p className="filters__count" role="status">
          Showing {visible.length} of {batteries.length} batteries
        </p>
      </div>

      {visible.length === 0 ? (
        <EmptyMessage title="No batteries match these filters">
          <button
            type="button"
            className="button"
            onClick={() => updateParams({ q: null, site: null, status: null })}
          >
            Clear filters
          </button>
        </EmptyMessage>
      ) : (
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Battery list">
          <table className="fleet-table">
            <thead>
              <tr>
                {COLUMNS.map(({ key, label, numeric }) => (
                  <SortableHeader
                    key={key}
                    label={label}
                    numeric={numeric}
                    direction={view.sort === key ? view.direction : null}
                    onSort={() => sortBy(key)}
                  />
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((battery) => (
                <BatteryRow key={battery.id} battery={battery} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

interface FleetSummaryProps {
  batteries: BatterySummary[];
  selected: BatteryStatus | null;
  onSelect: (status: BatteryStatus | null) => void;
}

/** Headline numbers that double as the status filter. */
function FleetSummary({ batteries, selected, onSelect }: FleetSummaryProps) {
  const counts = countByStatus(batteries);
  const tiles: { status: BatteryStatus | null; label: string; count: number }[] = [
    { status: null, label: 'All batteries', count: batteries.length },
    { status: 'critical', label: 'Critical', count: counts.critical },
    { status: 'warning', label: 'Warning', count: counts.warning },
    { status: 'normal', label: 'Normal', count: counts.normal },
  ];

  return (
    <div className="summary" role="group" aria-label="Filter by status">
      {tiles.map(({ status, label, count }) => (
        <button
          key={label}
          type="button"
          className="summary__tile"
          aria-pressed={selected === status}
          onClick={() => onSelect(status)}
        >
          <span className="summary__count">{count}</span>
          <span className="summary__label">
            {status && <StatusIcon status={status} />}
            {label}
          </span>
        </button>
      ))}
    </div>
  );
}

function BatteryRow({ battery }: { battery: BatterySummary }) {
  const { latest } = battery;
  return (
    <tr>
      <th scope="row">
        <Link to={`/batteries/${battery.id}`}>{battery.id}</Link>
        <span className="secondary">{battery.model}</span>
      </th>
      <td>{battery.site}</td>
      <td>
        <StatusBadge status={battery.status} />
      </td>
      {latest ? (
        <>
          <td className="numeric">
            <span className="charge">
              <span className="charge__bar" aria-hidden="true">
                <span style={{ width: `${latest.socPct}%` }} />
              </span>
              {formatMetric('soc', latest.socPct)}
            </span>
          </td>
          <td className="numeric">{formatMetric('temperature', latest.temperatureC)}</td>
          <td className="numeric">{formatMetric('voltage', latest.voltageV)}</td>
          <td className="numeric">{formatMetric('soh', latest.sohPct)}</td>
        </>
      ) : (
        <td colSpan={4}>No readings yet</td>
      )}
    </tr>
  );
}
