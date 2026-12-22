import { existsSync } from 'node:fs';
import { join } from 'node:path';

// Node's own --env-file-if-exists flag crashes together with --watch when the file is missing.
const ENV_FILE = join(import.meta.dirname, '../../.env');
if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);

function positiveInteger(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${name} must be a positive integer, got "${raw}"`);
  }
  return value;
}

export const config = {
  databaseUrl: process.env.DATABASE_URL ?? 'postgres://bfm:bfm@localhost:5432/bfm',
  host: process.env.HOST ?? '127.0.0.1',
  port: positiveInteger('PORT', 3000),
  tickMs: positiveInteger('TICK_MS', 3000),
  simulatorSeed: positiveInteger('SIMULATOR_SEED', 42),
};
