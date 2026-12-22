/** Runs against a real PostgreSQL, because much of the logic lives in SQL. */
import type { Alert, BatteryDetail, BatterySummary, History } from '@bfm/shared';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ingestReadings, listAlerts } from '../src/alerts.ts';
import { buildApp } from '../src/app.ts';
import { deleteOldReadings, saveBatteries } from '../src/batteries.ts';
import { createDatabase, migrate } from '../src/db.ts';
import { LiveStream } from '../src/live-stream.ts';
import type { Reading } from '../src/simulator.ts';
import { createFleet } from '../src/simulator.ts';

const db = createDatabase(
  process.env.TEST_DATABASE_URL ?? 'postgres://bfm:bfm@localhost:5432/bfm_test',
);
const live = new LiveStream();
let app: FastifyInstance;

function reading(values: Partial<Reading> & { secondsAgo?: number } = {}): Reading {
  const { secondsAgo = 0, ...rest } = values;
  return {
    batteryId: 'BAT-001',
    recordedAt: new Date(Date.now() - secondsAgo * 1000),
    temperatureC: 30,
    voltageV: 51,
    socPct: 60,
    sohPct: 95,
    ...rest,
  };
}

async function openAlert(): Promise<Alert> {
  await ingestReadings(db, [reading({ temperatureC: 50, secondsAgo: 60 })]);
  const [alert] = await listAlerts(db);
  return alert!;
}

beforeAll(async () => {
  await db.query('DROP SCHEMA public CASCADE');
  await db.query('CREATE SCHEMA public');
  await migrate(db);
  app = await buildApp({ db, live });
});

beforeEach(async () => {
  await db.query('TRUNCATE batteries, readings, alerts RESTART IDENTITY');
  await saveBatteries(db, createFleet(3));
});

afterAll(async () => {
  await app.close();
  await db.end();
});

describe('GET /api/batteries', () => {
  it('returns the latest reading, or null for a battery without data', async () => {
    await ingestReadings(db, [reading({ socPct: 61, secondsAgo: 30 })]);
    await ingestReadings(db, [reading({ socPct: 60 })]);

    const response = await app.inject('/api/batteries');
    const { items } = response.json<{ items: BatterySummary[] }>();

    expect(response.statusCode).toBe(200);
    expect(items).toHaveLength(3);
    expect(items[0]).toMatchObject({ id: 'BAT-001', status: 'normal', latest: { socPct: 60 } });
    expect(items[0]!.latest!.recordedAt).toMatch(/^\d{4}-\d\d-\d\dT[\d:.]+Z$/);
    expect(items[1]!.latest).toBeNull();
  });

  it('takes the status from the worst unresolved alert', async () => {
    await ingestReadings(db, [reading({ sohPct: 75, temperatureC: 60 })]);
    const { items } = (await app.inject('/api/batteries')).json<{ items: BatterySummary[] }>();
    expect(items[0]!.status).toBe('critical');
  });
});

describe('GET /api/batteries/:id', () => {
  it('includes the alert limits', async () => {
    const battery = (await app.inject('/api/batteries/BAT-002')).json<BatteryDetail>();
    expect(battery.thresholds.temperature).toMatchObject({ warning: 45, critical: 55 });
  });

  it('answers 404 for an unknown battery and 400 for a malformed id', async () => {
    const missing = await app.inject('/api/batteries/BAT-999');
    expect(missing.statusCode).toBe(404);
    expect(missing.json()).toEqual({
      error: { code: 'battery_not_found', message: 'No battery with id BAT-999' },
    });

    const malformed = await app.inject('/api/batteries/abc');
    expect(malformed.statusCode).toBe(400);
    expect(malformed.json().error.code).toBe('invalid_request');
  });
});

describe('GET /api/batteries/:id/readings', () => {
  it('averages readings per time bucket and leaves out older ones', async () => {
    // Two readings in the same 30 s bucket, aligned the same way as the query.
    const bucketStart = Math.floor(Date.now() / 30_000) * 30_000 - 60_000;
    await ingestReadings(db, [
      reading({ temperatureC: 30, recordedAt: new Date(bucketStart + 1000) }),
    ]);
    await ingestReadings(db, [
      reading({ temperatureC: 32, recordedAt: new Date(bucketStart + 2000) }),
    ]);
    await ingestReadings(db, [reading({ temperatureC: 40, secondsAgo: 2 * 3600 })]);

    const history = (await app.inject('/api/batteries/BAT-001/readings?range=1h')).json<History>();

    expect(history.bucketSeconds).toBe(30);
    expect(history.points).toHaveLength(1);
    expect(history.points[0]).toMatchObject({
      time: new Date(bucketStart).toISOString(),
      temperatureC: 31,
    });
  });

  it('rejects a range it does not know', async () => {
    const response = await app.inject('/api/batteries/BAT-001/readings?range=7d');
    expect(response.statusCode).toBe(400);
  });
});

describe('alerts', () => {
  it('keeps one alert while the problem lasts, then resolves it', async () => {
    await openAlert();
    await ingestReadings(db, [reading({ temperatureC: 51, secondsAgo: 30 })]);
    expect(await listAlerts(db)).toHaveLength(1);

    await ingestReadings(db, [reading({ temperatureC: 30 })]);
    expect(await listAlerts(db)).toMatchObject([{ state: 'resolved' }]);
  });

  it('acknowledges an alert, and repeating the request changes nothing', async () => {
    const { id } = await openAlert();
    const first = await app.inject({ method: 'POST', url: `/api/alerts/${id}/acknowledge` });
    const second = await app.inject({ method: 'POST', url: `/api/alerts/${id}/acknowledge` });

    expect(first.statusCode).toBe(200);
    expect(first.json<Alert>().state).toBe('acknowledged');
    expect(second.json()).toEqual(first.json());
  });

  it('asks for a new acknowledgement when an alert becomes critical', async () => {
    const { id } = await openAlert();
    await app.inject({ method: 'POST', url: `/api/alerts/${id}/acknowledge` });
    await ingestReadings(db, [reading({ temperatureC: 56 })]);

    expect(await listAlerts(db)).toMatchObject([
      { id, state: 'active', severity: 'critical', value: 56, threshold: 55 },
    ]);
  });

  it('answers 404, 409 and 400 when acknowledging is not possible', async () => {
    const post = (id: string | number) =>
      app.inject({ method: 'POST', url: `/api/alerts/${id}/acknowledge` });
    const { id } = await openAlert();
    await ingestReadings(db, [reading()]);

    expect((await post(id)).statusCode).toBe(409);
    expect((await post(999)).statusCode).toBe(404);
    expect((await post('abc')).statusCode).toBe(400);
    expect((await post('99999999999')).statusCode).toBe(400);
  });

  it('filters by state and battery', async () => {
    await ingestReadings(db, [
      reading({ temperatureC: 50 }),
      reading({ batteryId: 'BAT-002', socPct: 5 }),
    ]);
    const get = async (query: string) =>
      (await app.inject(`/api/alerts?${query}`)).json<{ items: Alert[] }>().items;

    expect(await get('batteryId=BAT-002')).toMatchObject([{ metric: 'soc', severity: 'critical' }]);
    expect(await get('state=active')).toHaveLength(2);
    expect(await get('state=resolved')).toHaveLength(0);
    expect(await get('limit=1')).toHaveLength(1);
  });
});

describe('deleteOldReadings', () => {
  it('removes only readings past the retention time', async () => {
    await ingestReadings(db, [reading({ secondsAgo: 25 * 3600 })]);
    await ingestReadings(db, [reading()]);
    expect(await deleteOldReadings(db, 24)).toBe(1);
  });
});

describe('GET /api/stream', () => {
  it('delivers events to a connected client', async () => {
    const address = await app.listen({ port: 0, host: '127.0.0.1' });
    const response = await fetch(`${address}/api/stream`);
    expect(response.headers.get('content-type')).toBe('text/event-stream');

    live.send('batteries', [{ id: 'BAT-001' }]);

    const decoder = new TextDecoder();
    let text = '';
    for await (const chunk of response.body!) {
      text += decoder.decode(chunk);
      if (text.includes('batteries')) break;
    }
    expect(text).toContain('event: batteries\ndata: [{"id":"BAT-001"}]\n\n');
  });
});

describe('errors', () => {
  it('answers unknown API routes with JSON', async () => {
    const response = await app.inject('/api/nope');
    expect(response.statusCode).toBe(404);
    expect(response.json().error.code).toBe('not_found');
  });

  it('hides internal details when the database fails', async () => {
    const brokenDb = createDatabase('postgres://nobody:wrong@localhost:1/none');
    const brokenApp = await buildApp({ db: brokenDb, live: new LiveStream() });
    const response = await brokenApp.inject('/api/batteries');
    expect(response.statusCode).toBe(500);
    expect(response.json()).toEqual({
      error: { code: 'internal_error', message: 'Something went wrong on the server' },
    });
    await brokenApp.close();
    await brokenDb.end();
  });
});
