import type { Battery, BatterySummary, History, HistoryPoint, HistoryRange } from '@bfm/shared';
import type { Database } from './db.ts';
import type { Reading } from './simulator.ts';

export async function saveBatteries(db: Database, batteries: Battery[]): Promise<void> {
  for (const battery of batteries) {
    await db.query(
      `INSERT INTO batteries (id, site, model, capacity_kwh, installed_on)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (id) DO NOTHING`,
      [battery.id, battery.site, battery.model, battery.capacityKwh, battery.installedOn],
    );
  }
}

/**
 * Each battery with its latest reading and its status.
 * The status is the worst unresolved alert, so the list and the alerts page always agree.
 */
export async function listBatteries(db: Database, id?: string): Promise<BatterySummary[]> {
  const { rows } = await db.query<BatterySummary>(
    `SELECT b.id,
            b.site,
            b.model,
            b.capacity_kwh AS "capacityKwh",
            to_char(b.installed_on, 'YYYY-MM-DD') AS "installedOn",
            CASE
              WHEN EXISTS (SELECT FROM alerts a WHERE a.battery_id = b.id
                             AND a.resolved_at IS NULL AND a.severity = 'critical') THEN 'critical'
              WHEN EXISTS (SELECT FROM alerts a WHERE a.battery_id = b.id
                             AND a.resolved_at IS NULL) THEN 'warning'
              ELSE 'normal'
            END AS status,
            latest.reading AS latest
       FROM batteries b
       LEFT JOIN LATERAL (
         SELECT json_build_object(
                  -- Inside JSON, PostgreSQL would use the session time zone. Always send UTC.
                  'recordedAt', to_char(r.recorded_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
                  'temperatureC', r.temperature_c,
                  'voltageV', r.voltage_v,
                  'socPct', r.soc_pct,
                  'sohPct', r.soh_pct
                ) AS reading
           FROM readings r
          WHERE r.battery_id = b.id
          ORDER BY r.recorded_at DESC
          LIMIT 1
       ) latest ON true
      WHERE $1::text IS NULL OR b.id = $1
      ORDER BY b.id`,
    [id ?? null],
  );
  return rows;
}

export async function getBattery(db: Database, id: string): Promise<BatterySummary | undefined> {
  const [battery] = await listBatteries(db, id);
  return battery;
}

export async function latestReadings(db: Database): Promise<Reading[]> {
  const batteries = await listBatteries(db);
  return batteries.flatMap(({ id, latest }) =>
    latest ? [{ ...latest, batteryId: id, recordedAt: new Date(latest.recordedAt) }] : [],
  );
}

/** Bucket sizes keep every range at roughly 70-120 points, whatever the raw row count is. */
const RANGES: Record<HistoryRange, { hours: number; bucketSeconds: number }> = {
  '1h': { hours: 1, bucketSeconds: 30 },
  '6h': { hours: 6, bucketSeconds: 300 },
  '24h': { hours: 24, bucketSeconds: 900 },
};

export async function getHistory(
  db: Database,
  batteryId: string,
  range: HistoryRange,
): Promise<History> {
  const { hours, bucketSeconds } = RANGES[range];
  const { rows } = await db.query<Omit<HistoryPoint, 'time'> & { time: Date }>(
    `SELECT date_bin(make_interval(secs => $3), recorded_at, 'epoch') AS time,
            round(avg(temperature_c)::numeric, 1)::float8 AS "temperatureC",
            round(avg(voltage_v)::numeric, 2)::float8 AS "voltageV",
            round(avg(soc_pct)::numeric, 1)::float8 AS "socPct",
            round(avg(soh_pct)::numeric, 1)::float8 AS "sohPct"
       FROM readings
      WHERE battery_id = $1
        AND recorded_at >= now() - make_interval(hours => $2)
      GROUP BY time
      ORDER BY time`,
    [batteryId, hours, bucketSeconds],
  );
  return {
    range,
    bucketSeconds,
    points: rows.map((row) => ({ ...row, time: row.time.toISOString() })),
  };
}

export async function deleteOldReadings(db: Database, retentionHours: number): Promise<number> {
  const { rowCount } = await db.query(
    'DELETE FROM readings WHERE recorded_at < now() - make_interval(hours => $1)',
    [retentionHours],
  );
  return rowCount ?? 0;
}
