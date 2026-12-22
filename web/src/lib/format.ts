import type { Measurements, Metric } from '@bfm/shared';

interface MetricInfo {
  label: string;
  unit: string;
  digits: number;
  /** Fixed chart range, so charts of different batteries can be compared at a glance */
  chartRange: [min: number, max: number];
  read: (measurements: Measurements) => number;
}

export const METRICS: Record<Metric, MetricInfo> = {
  temperature: {
    label: 'Temperature',
    unit: '°C',
    digits: 1,
    chartRange: [10, 70],
    read: (m) => m.temperatureC,
  },
  voltage: {
    label: 'Voltage',
    unit: 'V',
    digits: 2,
    chartRange: [44, 56],
    read: (m) => m.voltageV,
  },
  soc: {
    label: 'State of charge',
    unit: '%',
    digits: 1,
    chartRange: [0, 100],
    read: (m) => m.socPct,
  },
  soh: {
    label: 'State of health',
    unit: '%',
    digits: 1,
    chartRange: [60, 100],
    read: (m) => m.sohPct,
  },
};

export function formatMetric(metric: Metric, value: number): string {
  const { digits, unit } = METRICS[metric];
  return `${value.toFixed(digits)}\u00a0${unit}`;
}

/** Limits are whole numbers, so "45 °C" reads better than "45.0 °C". */
export function formatLimit(metric: Metric, value: number): string {
  return `${value}\u00a0${METRICS[metric].unit}`;
}

const timeFormat = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });
const timeWithSecondsFormat = new Intl.DateTimeFormat('en-GB', { timeStyle: 'medium' });
const dateTimeFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});
const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeZone: 'UTC' });

export const formatTime = (iso: string) => timeFormat.format(new Date(iso));
export const formatTimeWithSeconds = (iso: string) => timeWithSecondsFormat.format(new Date(iso));
export const formatDateTime = (iso: string) => dateTimeFormat.format(new Date(iso));
export const formatDate = (isoDate: string) => dateFormat.format(new Date(isoDate));
