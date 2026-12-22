import type { Measurements } from '@bfm/shared';
import { describe, expect, it } from 'vitest';
import { evaluateReading } from '../src/alert-rules.ts';

const healthy: Measurements = { temperatureC: 30, voltageV: 51, socPct: 60, sohPct: 95 };

describe('evaluateReading', () => {
  it('does nothing for a healthy battery', () => {
    expect(evaluateReading(healthy, [])).toEqual([]);
  });

  it('opens a warning exactly at the limit', () => {
    expect(evaluateReading({ ...healthy, temperatureC: 45 }, [])).toEqual([
      { type: 'open', metric: 'temperature', severity: 'warning', value: 45, threshold: 45 },
    ]);
    expect(evaluateReading({ ...healthy, temperatureC: 44.9 }, [])).toEqual([]);
  });

  it('opens a critical alert directly when the value jumps past both limits', () => {
    expect(evaluateReading({ ...healthy, socPct: 8 }, [])).toEqual([
      { type: 'open', metric: 'soc', severity: 'critical', value: 8, threshold: 10 },
    ]);
  });

  it('opens one alert for each metric that crossed a limit', () => {
    const changes = evaluateReading({ ...healthy, voltageV: 46, sohPct: 75 }, []);
    expect(changes.map((change) => change.type === 'open' && change.metric)).toEqual([
      'voltage',
      'soh',
    ]);
  });

  it('escalates an open warning once the critical limit is crossed', () => {
    const open = [{ id: 7, metric: 'temperature' as const, severity: 'warning' as const }];
    expect(evaluateReading({ ...healthy, temperatureC: 56 }, open)).toEqual([
      { type: 'escalate', alertId: 7, value: 56, threshold: 55 },
    ]);
  });

  it('does not open a second alert while one is unresolved', () => {
    const open = [{ id: 7, metric: 'temperature' as const, severity: 'critical' as const }];
    expect(evaluateReading({ ...healthy, temperatureC: 58 }, open)).toEqual([]);
  });

  it.each([
    {
      metric: 'temperature' as const,
      inMargin: { temperatureC: 43.5 },
      clear: { temperatureC: 42.9 },
    },
    { metric: 'voltage' as const, inMargin: { voltageV: 47.4 }, clear: { voltageV: 47.6 } },
  ])('resolves $metric only after it leaves the safety margin', ({ metric, inMargin, clear }) => {
    const open = [{ id: 7, metric, severity: 'warning' as const }];
    expect(evaluateReading({ ...healthy, ...inMargin }, open)).toEqual([]);
    expect(evaluateReading({ ...healthy, ...clear }, open)).toEqual([
      { type: 'resolve', alertId: 7 },
    ]);
  });
});
