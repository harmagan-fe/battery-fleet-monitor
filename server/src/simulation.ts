import type { FastifyBaseLogger } from 'fastify';
import { ingestReadings } from './alerts.ts';
import { deleteOldReadings, latestReadings, listBatteries, saveBatteries } from './batteries.ts';
import type { Database } from './db.ts';
import type { LiveStream } from './live-stream.ts';
import { createFleet, Simulator } from './simulator.ts';

const RETENTION_HOURS = 24;
const CLEANUP_INTERVAL_MS = 10 * 60_000;

/** Makes sure there is a fleet with history, so the charts are not empty on first run. */
export async function prepareSimulator(db: Database, seed: number): Promise<Simulator> {
  const fleet = createFleet();
  await saveBatteries(db, fleet);

  const simulator = new Simulator(fleet, seed);
  const latest = await latestReadings(db);
  if (latest.length > 0) {
    simulator.resume(latest);
  } else {
    for (const at of backfillTimes(new Date())) {
      await ingestReadings(db, simulator.tick(at));
    }
  }
  return simulator;
}

/** 24 hours of timestamps: every 5 minutes, then every 30 seconds for the last hour. */
export function backfillTimes(now: Date): Date[] {
  const times: Date[] = [];
  let secondsAgo = RETENTION_HOURS * 3600;
  while (secondsAgo > 0) {
    times.push(new Date(now.getTime() - secondsAgo * 1000));
    secondsAgo -= secondsAgo > 3600 ? 300 : 30;
  }
  return times;
}

/** Produces readings until the returned function is called. */
export function startSimulation(
  db: Database,
  live: LiveStream,
  simulator: Simulator,
  tickMs: number,
  log: FastifyBaseLogger,
): () => void {
  let timer: NodeJS.Timeout;
  let stopped = false;
  let lastCleanup = 0;

  async function run() {
    try {
      const { alertsChanged } = await ingestReadings(db, simulator.tick(new Date()));
      if (live.clientCount > 0) {
        live.send('batteries', await listBatteries(db));
        if (alertsChanged) live.send('alerts', {});
      }
      if (Date.now() - lastCleanup > CLEANUP_INTERVAL_MS) {
        await deleteOldReadings(db, RETENTION_HOURS);
        lastCleanup = Date.now();
      }
    } catch (error) {
      log.error(error, 'Simulation tick failed');
    }
    // Scheduled after the work is done, so slow ticks never overlap.
    if (!stopped) timer = setTimeout(run, tickMs);
  }

  timer = setTimeout(run, tickMs);
  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}
