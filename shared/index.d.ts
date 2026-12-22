/**
 * The API contract: every JSON shape that crosses the network.
 * Types only, so nothing from this package ends up in either build.
 */

export type Metric = 'temperature' | 'voltage' | 'soc' | 'soh';
export type Severity = 'warning' | 'critical';
export type BatteryStatus = 'normal' | Severity;

export interface Measurements {
  temperatureC: number;
  voltageV: number;
  /** State of charge, 0-100 % */
  socPct: number;
  /** State of health, 0-100 % of the original capacity */
  sohPct: number;
}

export interface Battery {
  id: string;
  site: string;
  model: string;
  capacityKwh: number;
  /** Calendar date, YYYY-MM-DD */
  installedOn: string;
}

export interface BatterySummary extends Battery {
  status: BatteryStatus;
  /** null until the first reading arrives */
  latest: (Measurements & { recordedAt: string }) | null;
}

export interface Threshold {
  /** Which side of the limits is unhealthy */
  direction: 'above' | 'below';
  warning: number;
  critical: number;
  /** How far back past the warning limit a value must move before its alert resolves */
  clearMargin: number;
}

export type Thresholds = Record<Metric, Threshold>;

export interface BatteryDetail extends BatterySummary {
  thresholds: Thresholds;
}

export type HistoryRange = '1h' | '6h' | '24h';

/** Averages over one time bucket */
export interface HistoryPoint extends Measurements {
  time: string;
}

export interface History {
  range: HistoryRange;
  bucketSeconds: number;
  points: HistoryPoint[];
}

export type AlertState = 'active' | 'acknowledged' | 'resolved';

export interface Alert {
  id: number;
  batteryId: string;
  site: string;
  metric: Metric;
  severity: Severity;
  /** The value that opened the alert, or last raised its severity */
  value: number;
  /** The limit that value crossed */
  threshold: number;
  openedAt: string;
  acknowledgedAt: string | null;
  resolvedAt: string | null;
  state: AlertState;
}

export interface ListResponse<T> {
  items: T[];
}

export interface ApiError {
  error: { code: string; message: string };
}
