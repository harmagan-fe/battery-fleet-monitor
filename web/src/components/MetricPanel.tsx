import type { History, HistoryPoint, Metric, Threshold } from '@bfm/shared';
import { formatDateTime, formatLimit, formatMetric, formatTime, METRICS } from '../lib/format';
import { LineChart } from './LineChart';

interface MetricPanelProps {
  metric: Metric;
  history: History;
  /** The live reading, drawn as the newest point */
  latest: HistoryPoint | null;
  threshold: Threshold;
}

export function MetricPanel({ metric, history, latest, threshold }: MetricPanelProps) {
  const { label, chartRange, read } = METRICS[metric];
  const lastBucket = history.points.at(-1);
  const isNewer = latest && (!lastBucket || latest.time > lastBucket.time);
  const points = isNewer ? [...history.points, latest] : history.points;
  const values = points.map(read);
  const current = values.at(-1);
  if (current === undefined) return null;

  const format = (value: number) => formatMetric(metric, value);
  const summary =
    `${label}, last ${history.range}: between ${format(Math.min(...values))} and ` +
    `${format(Math.max(...values))}, now ${format(current)}. Full data in the table below.`;

  return (
    <section className="panel" aria-labelledby={`${metric}-title`}>
      <header className="panel__header">
        <h2 id={`${metric}-title`}>{label}</h2>
        <p className="panel__value">{format(current)}</p>
      </header>
      <LineChart
        label={summary}
        points={points.map((point) => ({ time: Date.parse(point.time), value: read(point) }))}
        valueRange={chartRange}
        limits={[
          { value: threshold.warning, label: `Warning ${formatLimit(metric, threshold.warning)}` },
          {
            value: threshold.critical,
            label: `Critical ${formatLimit(metric, threshold.critical)}`,
          },
        ]}
        maxGapMs={history.bucketSeconds * 3 * 1000}
        formatValue={format}
        formatTime={(time) => formatTime(new Date(time).toISOString())}
      />
      <details>
        <summary>Show {label.toLowerCase()} as a table</summary>
        <div
          className="table-scroll table-scroll--short"
          tabIndex={0}
          role="region"
          aria-label={`${label} data`}
        >
          <table>
            <thead>
              <tr>
                <th scope="col">Time</th>
                <th scope="col" className="numeric">
                  {label}
                </th>
              </tr>
            </thead>
            <tbody>
              {points.toReversed().map((point) => (
                <tr key={point.time}>
                  <td>{formatDateTime(point.time)}</td>
                  <td className="numeric">{format(read(point))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
