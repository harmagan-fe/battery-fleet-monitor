import type { Battery, Measurements } from '@bfm/shared';

export type Reading = Measurements & { batteryId: string; recordedAt: Date };

/** What is wrong with a battery. Most are healthy; the rest cross a limit on purpose. */
type Fault = 'none' | 'overheating' | 'weakCell' | 'aged' | 'deepDischarge';

const FAULTS: Record<string, Fault> = {
  'BAT-005': 'overheating',
  'BAT-012': 'overheating',
  'BAT-024': 'overheating',
  'BAT-008': 'weakCell',
  'BAT-019': 'weakCell',
  'BAT-014': 'aged',
  'BAT-030': 'aged',
  'BAT-021': 'deepDischarge',
  'BAT-033': 'deepDischarge',
};

const SITES = ['North Depot', 'Harbor Yard', 'Riverside Depot', 'Airport Hub'];
const MODELS = [
  { model: 'LFP-48-50', capacityKwh: 2.4 },
  { model: 'LFP-48-100', capacityKwh: 4.8 },
];

const DISCHARGE_PCT_PER_HOUR = 40;
const CHARGE_PCT_PER_HOUR = 60;
const THERMAL_TIME_CONSTANT_S = 600;
const COOLING_FAULT_PERIOD_S = 90 * 60;

export function createFleet(size = 36): Battery[] {
  return Array.from({ length: size }, (_, index) => ({
    id: `BAT-${String(index + 1).padStart(3, '0')}`,
    site: SITES[index % SITES.length]!,
    ...MODELS[index % 3 === 0 ? 1 : 0]!,
    installedOn: new Date(Date.UTC(2022, index, 10)).toISOString().slice(0, 10),
  }));
}

/** Small seeded random generator (mulberry32), so a seed always gives the same fleet. */
function createRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface BatteryState {
  id: string;
  fault: Fault;
  charging: boolean;
  soc: number;
  soh: number;
  temperature: number;
  ambient: number;
  /** Shifts the cooling-fault cycle so the hot batteries do not move together */
  phase: number;
}

export class Simulator {
  readonly #random: () => number;
  readonly #states: BatteryState[];
  #lastTick: Date | null = null;

  constructor(batteries: Battery[], seed: number) {
    this.#random = createRandom(seed);
    this.#states = batteries.map(({ id }) => {
      const fault = FAULTS[id] ?? 'none';
      const ambient = this.#between(21, 27);
      return {
        id,
        fault,
        charging: this.#random() < 0.4,
        soc: this.#between(35, 90),
        soh: fault === 'aged' ? (id === 'BAT-014' ? 67.4 : 77.8) : this.#between(86, 99),
        temperature: ambient + 5,
        ambient,
        phase: this.#between(0, 2 * Math.PI),
      };
    });
  }

  /** Continues from stored values after a restart, so charts do not jump. */
  resume(latest: Reading[]): void {
    for (const reading of latest) {
      const state = this.#states.find(({ id }) => id === reading.batteryId);
      if (!state) continue;
      state.soc = reading.socPct;
      state.soh = reading.sohPct;
      state.temperature = reading.temperatureC;
    }
  }

  /** Advances every battery to the given time and returns one reading for each. */
  tick(at: Date): Reading[] {
    const seconds = this.#lastTick ? (at.getTime() - this.#lastTick.getTime()) / 1000 : 0;
    this.#lastTick = at;
    return this.#states.map((state) => this.#advance(state, at, seconds));
  }

  #advance(state: BatteryState, at: Date, seconds: number): Reading {
    const hours = seconds / 3600;
    const emptyAt = state.fault === 'deepDischarge' ? 6 : 28;

    state.soc += (state.charging ? CHARGE_PCT_PER_HOUR : -DISCHARGE_PCT_PER_HOUR) * hours;
    if (state.soc >= 97) state.charging = false;
    if (state.soc <= emptyAt) state.charging = true;
    state.soc = Math.min(100, Math.max(3, state.soc));

    let targetTemperature = state.ambient + (state.charging ? 8 : 5);
    if (state.fault === 'overheating') {
      const cycle = (at.getTime() / 1000 / COOLING_FAULT_PERIOD_S) * 2 * Math.PI;
      targetTemperature = 49 + 11 * Math.sin(cycle + state.phase);
    }
    const response = 1 - Math.exp(-seconds / THERMAL_TIME_CONSTANT_S);
    state.temperature += (targetTemperature - state.temperature) * response;

    let voltage = 48 + 6 * (state.soc / 100) + (state.charging ? 0.8 : -0.8);
    if (state.fault === 'weakCell') voltage -= 4.5;

    return {
      batteryId: state.id,
      recordedAt: at,
      temperatureC: round(state.temperature + this.#between(-0.2, 0.2), 1),
      voltageV: round(voltage + this.#between(-0.06, 0.06), 2),
      socPct: round(state.soc, 1),
      sohPct: round(state.soh, 1),
    };
  }

  #between(min: number, max: number): number {
    return min + this.#random() * (max - min);
  }
}

function round(value: number, digits: number): number {
  return Number(value.toFixed(digits));
}
