import type { Measurements, Metric, Severity, Thresholds } from '@bfm/shared';

/** Demo limits for a 48 V (16-cell) LFP pack. Not taken from a real datasheet. */
export const THRESHOLDS: Thresholds = {
  temperature: { direction: 'above', warning: 45, critical: 55, clearMargin: 2 },
  voltage: { direction: 'below', warning: 47, critical: 45, clearMargin: 0.5 },
  soc: { direction: 'below', warning: 20, critical: 10, clearMargin: 3 },
  soh: { direction: 'below', warning: 80, critical: 70, clearMargin: 1 },
};

export const METRICS = Object.keys(THRESHOLDS) as Metric[];

export interface UnresolvedAlert {
  id: number;
  metric: Metric;
  severity: Severity;
}

export type AlertChange =
  | { type: 'open'; metric: Metric; severity: Severity; value: number; threshold: number }
  | { type: 'escalate'; alertId: number; value: number; threshold: number }
  | { type: 'resolve'; alertId: number };

export function metricValue(measurements: Measurements, metric: Metric): number {
  switch (metric) {
    case 'temperature':
      return measurements.temperatureC;
    case 'voltage':
      return measurements.voltageV;
    case 'soc':
      return measurements.socPct;
    case 'soh':
      return measurements.sohPct;
  }
}

/**
 * Compares one reading with the battery's unresolved alerts and says what should change.
 * Pure on purpose: no database and no clock, so every rule can be unit tested.
 */
export function evaluateReading(
  measurements: Measurements,
  unresolved: UnresolvedAlert[],
): AlertChange[] {
  const changes: AlertChange[] = [];

  for (const metric of METRICS) {
    const { direction, warning, critical, clearMargin } = THRESHOLDS[metric];
    const value = metricValue(measurements, metric);
    const alert = unresolved.find((candidate) => candidate.metric === metric);

    // Flip "below" metrics so that a higher number is always worse.
    const sign = direction === 'above' ? 1 : -1;
    const isWarning = value * sign >= warning * sign;
    const isCritical = value * sign >= critical * sign;
    const isClear = value * sign < warning * sign - clearMargin;

    if (!alert) {
      if (isWarning) {
        const severity = isCritical ? 'critical' : 'warning';
        const threshold = isCritical ? critical : warning;
        changes.push({ type: 'open', metric, severity, value, threshold });
      }
    } else if (isCritical && alert.severity === 'warning') {
      changes.push({ type: 'escalate', alertId: alert.id, value, threshold: critical });
    } else if (isClear) {
      changes.push({ type: 'resolve', alertId: alert.id });
    }
    // Otherwise the value sits between the two limits: keep the alert as it is.
  }

  return changes;
}
