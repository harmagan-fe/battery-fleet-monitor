import { describe, expect, it } from 'vitest';
import { evaluateReading } from '../src/alert-rules.ts';
import { backfillTimes } from '../src/simulation.ts';
import { createFleet, Simulator } from '../src/simulator.ts';

const NOW = new Date('2026-01-15T12:00:00Z');
const fleet = createFleet();

function simulateDay(seed: number) {
  const simulator = new Simulator(fleet, seed);
  return backfillTimes(NOW).flatMap((at) => simulator.tick(at));
}

describe('Simulator', () => {
  it('gives the same readings for the same seed', () => {
    expect(simulateDay(1)).toEqual(simulateDay(1));
    expect(simulateDay(1)).not.toEqual(simulateDay(2));
  });

  it('keeps every value physically plausible', () => {
    for (const reading of simulateDay(42)) {
      expect(reading.socPct).toBeGreaterThanOrEqual(0);
      expect(reading.socPct).toBeLessThanOrEqual(100);
      expect(reading.temperatureC).toBeGreaterThan(10);
      expect(reading.temperatureC).toBeLessThan(70);
      expect(reading.voltageV).toBeGreaterThan(43);
      expect(reading.voltageV).toBeLessThan(56);
    }
  });

  it('pushes only the faulty batteries past a limit', () => {
    const affected = new Set(
      simulateDay(42)
        .filter((reading) => evaluateReading(reading, []).length > 0)
        .map((reading) => reading.batteryId),
    );
    expect([...affected].sort()).toEqual([
      'BAT-005',
      'BAT-008',
      'BAT-012',
      'BAT-014',
      'BAT-019',
      'BAT-021',
      'BAT-024',
      'BAT-030',
      'BAT-033',
    ]);
  });

  it('continues from stored readings after a restart', () => {
    const [stored] = new Simulator(fleet, 1).tick(NOW);
    const restarted = new Simulator(fleet, 2);
    restarted.resume([{ ...stored!, socPct: 51.5, sohPct: 88.8 }]);
    expect(restarted.tick(NOW)[0]).toMatchObject({ socPct: 51.5, sohPct: 88.8 });
  });
});

describe('backfillTimes', () => {
  it('covers the last 24 hours, oldest first, with more detail in the last hour', () => {
    const times = backfillTimes(NOW).map((time) => (NOW.getTime() - time.getTime()) / 1000);
    expect(times[0]).toBe(24 * 3600);
    expect(times[1]).toBe(24 * 3600 - 300);
    expect(times.at(-1)).toBe(30);
  });
});
