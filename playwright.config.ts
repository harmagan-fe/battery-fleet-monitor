import { defineConfig } from '@playwright/test';

const PORT = 3100;

export default defineConfig({
  testDir: 'e2e',
  // The tests share one server and one database, and one of them acknowledges an alert.
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: `http://127.0.0.1:${PORT}`, trace: 'retain-on-failure' },
  webServer: {
    // Runs the production build, so "npm run build" has to come first.
    command: 'npm run db:reset -w server && npm start',
    url: `http://127.0.0.1:${PORT}/api/health`,
    env: {
      DATABASE_URL: process.env.E2E_DATABASE_URL ?? 'postgres://bfm:bfm@localhost:5432/bfm_e2e',
      PORT: String(PORT),
      TICK_MS: '1000',
      LOG_LEVEL: 'warn',
    },
  },
});
