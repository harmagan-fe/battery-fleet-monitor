import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    // The API tests share one database, so test files must not run at the same time.
    fileParallelism: false,
  },
});
