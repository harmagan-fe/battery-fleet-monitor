import type { BatteryDetail, BatterySummary, History, ListResponse } from '@bfm/shared';
import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { Type } from 'typebox';
import { THRESHOLDS } from '../alert-rules.ts';
import { getBattery, getHistory, listBatteries } from '../batteries.ts';
import type { Database } from '../db.ts';
import { HttpError } from '../errors.ts';

const BatteryParams = Type.Object({ id: Type.String({ pattern: '^BAT-[0-9]{3}$' }) });
const HistoryQuery = Type.Object({
  range: Type.Union([Type.Literal('1h'), Type.Literal('6h'), Type.Literal('24h')], {
    default: '1h',
  }),
});

export function batteryRoutes(db: Database): FastifyPluginAsyncTypebox {
  return async (app) => {
    async function findBattery(id: string): Promise<BatterySummary> {
      const battery = await getBattery(db, id);
      if (!battery) throw new HttpError(404, 'battery_not_found', `No battery with id ${id}`);
      return battery;
    }

    app.get('/batteries', async (): Promise<ListResponse<BatterySummary>> => {
      return { items: await listBatteries(db) };
    });

    app.get(
      '/batteries/:id',
      { schema: { params: BatteryParams } },
      async (request): Promise<BatteryDetail> => {
        return { ...(await findBattery(request.params.id)), thresholds: THRESHOLDS };
      },
    );

    app.get(
      '/batteries/:id/readings',
      { schema: { params: BatteryParams, querystring: HistoryQuery } },
      async (request): Promise<History> => {
        await findBattery(request.params.id);
        return getHistory(db, request.params.id, request.query.range);
      },
    );
  };
}
