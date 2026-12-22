import { existsSync } from 'node:fs';
import { join } from 'node:path';
import fastifyStatic from '@fastify/static';
import Fastify from 'fastify';
import type { FastifyInstance } from 'fastify';
import type { ApiError } from '@bfm/shared';
import type { Database } from './db.ts';
import { registerErrorHandler } from './errors.ts';
import type { LiveStream } from './live-stream.ts';
import { alertRoutes } from './routes/alerts.ts';
import { batteryRoutes } from './routes/batteries.ts';

const WEB_BUILD_DIR = join(import.meta.dirname, '../../web/dist');

interface AppOptions {
  db: Database;
  live: LiveStream;
  logger?: boolean;
}

export async function buildApp({ db, live, logger = false }: AppOptions): Promise<FastifyInstance> {
  const app = Fastify({ logger: logger && { level: process.env.LOG_LEVEL ?? 'info' } });
  registerErrorHandler(app);

  app.get('/api/health', async () => {
    await db.query('SELECT 1');
    return { status: 'ok' };
  });
  app.get('/api/stream', (_request, reply) => {
    // Fastify must not end this response: it stays open until the client leaves.
    reply.hijack();
    live.add(reply.raw);
  });
  await app.register(batteryRoutes(db), { prefix: '/api' });
  await app.register(
    alertRoutes(db, async () => live.send('alerts', {})),
    { prefix: '/api' },
  );
  // Runs before the server waits for open connections, which streams would never finish.
  app.addHook('preClose', async () => live.close());

  const hasWebBuild = existsSync(WEB_BUILD_DIR);
  if (hasWebBuild) await app.register(fastifyStatic, { root: WEB_BUILD_DIR });

  app.setNotFoundHandler((request, reply) => {
    const isPage = request.method === 'GET' && !request.url.startsWith('/api/');
    // Unknown pages get index.html, because the browser router owns those URLs.
    if (hasWebBuild && isPage) return reply.sendFile('index.html');
    return reply.status(404).send({
      error: { code: 'not_found', message: `No route for ${request.method} ${request.url}` },
    } satisfies ApiError);
  });

  return app;
}
