/** Drops everything in the configured database. Used before end-to-end tests. */
import { config } from './config.ts';
import { createDatabase } from './db.ts';

if (process.env.NODE_ENV === 'production') {
  throw new Error('Refusing to reset a production database');
}

const db = createDatabase(config.databaseUrl);
await db.query('DROP SCHEMA public CASCADE');
await db.query('CREATE SCHEMA public');
await db.end();
console.log('Database reset');
