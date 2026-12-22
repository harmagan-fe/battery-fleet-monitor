import { buildApp } from './app.ts';
import { config } from './config.ts';
import { createDatabase, migrate } from './db.ts';
import { LiveStream } from './live-stream.ts';
import { prepareSimulator, startSimulation } from './simulation.ts';

const db = createDatabase(config.databaseUrl);
await migrate(db);

const live = new LiveStream();
const app = await buildApp({ db, live, logger: true });

app.log.info('Preparing simulated fleet');
const simulator = await prepareSimulator(db, config.simulatorSeed);
const stopSimulation = startSimulation(db, live, simulator, config.tickMs, app.log);

await app.listen({ host: config.host, port: config.port });

async function shutdown() {
  stopSimulation();
  await app.close();
  await db.end();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
