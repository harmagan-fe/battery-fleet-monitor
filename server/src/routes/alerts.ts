import type { Alert, ListResponse } from '@bfm/shared';
import type { FastifyPluginAsyncTypebox } from '@fastify/type-provider-typebox';
import { Type } from 'typebox';
import { acknowledgeAlert, listAlerts } from '../alerts.ts';
import type { Database } from '../db.ts';
import { HttpError } from '../errors.ts';

const AlertsQuery = Type.Object({
  state: Type.Optional(
    Type.Union([Type.Literal('active'), Type.Literal('acknowledged'), Type.Literal('resolved')]),
  ),
  batteryId: Type.Optional(Type.String()),
  limit: Type.Integer({ minimum: 1, maximum: 200, default: 100 }),
});
// The upper bound is PostgreSQL's integer limit: larger ids would fail inside the query.
const AlertParams = Type.Object({ id: Type.Integer({ minimum: 1, maximum: 2_147_483_647 }) });

export function alertRoutes(
  db: Database,
  onChange: () => Promise<void>,
): FastifyPluginAsyncTypebox {
  return async (app) => {
    app.get(
      '/alerts',
      { schema: { querystring: AlertsQuery } },
      async (request): Promise<ListResponse<Alert>> => {
        return { items: await listAlerts(db, request.query) };
      },
    );

    app.post(
      '/alerts/:id/acknowledge',
      { schema: { params: AlertParams } },
      async (request): Promise<Alert> => {
        const result = await acknowledgeAlert(db, request.params.id);
        switch (result.outcome) {
          case 'not_found':
            throw new HttpError(404, 'alert_not_found', `No alert with id ${request.params.id}`);
          case 'already_resolved':
            throw new HttpError(409, 'alert_resolved', 'This alert has already been resolved');
          case 'ok':
            await onChange();
            return result.alert;
        }
      },
    );
  };
}
