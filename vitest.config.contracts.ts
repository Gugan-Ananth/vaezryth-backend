import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    globalSetup: ['./test/support/postgres.ts'],
    include: [
      'test/contracts/**/*.contract.ts',
      'test/integration/**/*.integration.ts',
    ],
  },
});
