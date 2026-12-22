import type { Battery, BatteryStatus, BatterySummary, Measurements } from '@bfm/shared';

export function battery(
  fields: Partial<Battery> & { status?: BatteryStatus } = {},
  measurements: Partial<Measurements> = {},
): BatterySummary {
  return {
    id: 'BAT-001',
    site: 'North Depot',
    model: 'LFP-48-50',
    capacityKwh: 2.4,
    installedOn: '2024-01-10',
    status: 'normal',
    latest: {
      recordedAt: '2026-01-15T12:00:00.000Z',
      temperatureC: 30,
      voltageV: 51,
      socPct: 60,
      sohPct: 95,
      ...measurements,
    },
    ...fields,
  };
}
