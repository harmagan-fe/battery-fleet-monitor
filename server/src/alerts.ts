import type { Alert, AlertState } from '@bfm/shared';
import type { ClientBase } from 'pg';
import { evaluateReading } from './alert-rules.ts';
import type { AlertChange, UnresolvedAlert } from './alert-rules.ts';
import { withTransaction } from './db.ts';
import type { Database } from './db.ts';
import type { Reading } from './simulator.ts';

/** Stores one reading per battery and updates alerts in the same transaction. */
export async function ingestReadings(
  db: Database,
  readings: Reading[],
): Promise<{ alertsChanged: boolean }> {
  return withTransaction(db, async (client) => {
    // One round trip for the whole fleet instead of one INSERT per battery.
    await client.query(
      `INSERT INTO readings (battery_id, recorded_at, temperature_c, voltage_v, soc_pct, soh_pct)
       SELECT * FROM unnest($1::text[], $2::timestamptz[], $3::float8[], $4::float8[], $5::float8[], $6::float8[])`,
      [
        readings.map((r) => r.batteryId),
        readings.map((r) => r.recordedAt),
        readings.map((r) => r.temperatureC),
        readings.map((r) => r.voltageV),
        readings.map((r) => r.socPct),
        readings.map((r) => r.sohPct),
      ],
    );

    // Row locks stop an acknowledgement from slipping in between this read and the updates.
    const { rows: unresolved } = await client.query<UnresolvedAlert & { batteryId: string }>(
      `SELECT id, battery_id AS "batteryId", metric, severity
         FROM alerts WHERE resolved_at IS NULL FOR UPDATE`,
    );

    let alertsChanged = false;
    for (const reading of readings) {
      const own = unresolved.filter((alert) => alert.batteryId === reading.batteryId);
      for (const change of evaluateReading(reading, own)) {
        await applyChange(client, reading, change);
        alertsChanged = true;
      }
    }
    return { alertsChanged };
  });
}

async function applyChange(client: ClientBase, reading: Reading, change: AlertChange) {
  switch (change.type) {
    case 'open':
      return client.query(
        `INSERT INTO alerts (battery_id, metric, severity, value, threshold, opened_at)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          reading.batteryId,
          change.metric,
          change.severity,
          change.value,
          change.threshold,
          reading.recordedAt,
        ],
      );
    case 'escalate':
      // It got worse after someone looked at it, so it needs a new acknowledgement.
      return client.query(
        `UPDATE alerts
            SET severity = 'critical', value = $2, threshold = $3, acknowledged_at = NULL
          WHERE id = $1`,
        [change.alertId, change.value, change.threshold],
      );
    case 'resolve':
      return client.query('UPDATE alerts SET resolved_at = $2 WHERE id = $1', [
        change.alertId,
        reading.recordedAt,
      ]);
  }
}

const STATE_SQL = `CASE
  WHEN a.resolved_at IS NOT NULL THEN 'resolved'
  WHEN a.acknowledged_at IS NOT NULL THEN 'acknowledged'
  ELSE 'active'
END`;

interface AlertFilter {
  id?: number;
  state?: AlertState;
  batteryId?: string;
  limit?: number;
}

export async function listAlerts(db: Database, filter: AlertFilter = {}): Promise<Alert[]> {
  const { rows } = await db.query<Alert>(
    `SELECT a.id,
            a.battery_id AS "batteryId",
            b.site,
            a.metric,
            a.severity,
            a.value,
            a.threshold,
            a.opened_at AS "openedAt",
            a.acknowledged_at AS "acknowledgedAt",
            a.resolved_at AS "resolvedAt",
            ${STATE_SQL} AS state
       FROM alerts a
       JOIN batteries b ON b.id = a.battery_id
      WHERE ($1::int IS NULL OR a.id = $1)
        AND ($2::text IS NULL OR ${STATE_SQL} = $2)
        AND ($3::text IS NULL OR a.battery_id = $3)
      ORDER BY a.opened_at DESC, a.id DESC
      LIMIT $4`,
    [filter.id ?? null, filter.state ?? null, filter.batteryId ?? null, filter.limit ?? 100],
  );
  return rows;
}

export type AcknowledgeResult =
  { outcome: 'ok'; alert: Alert } | { outcome: 'not_found' } | { outcome: 'already_resolved' };

/** Safe to repeat: acknowledging twice keeps the first timestamp. */
export async function acknowledgeAlert(db: Database, id: number): Promise<AcknowledgeResult> {
  await db.query(
    `UPDATE alerts SET acknowledged_at = now()
      WHERE id = $1 AND acknowledged_at IS NULL AND resolved_at IS NULL`,
    [id],
  );
  const [alert] = await listAlerts(db, { id });
  if (!alert) return { outcome: 'not_found' };
  // Acknowledged earlier and resolved since is still fine: the caller got what they asked for.
  if (alert.acknowledgedAt === null) return { outcome: 'already_resolved' };
  return { outcome: 'ok', alert };
}
