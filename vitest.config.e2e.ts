import { defineConfig } from 'vitest/config';

// The suite talks to the local development services, so it follows the
// endpoint of the committed `.env` instead of a second, hard-coded list.
process.loadEnvFile();

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    testTimeout: 30_000,
    hookTimeout: 30_000,
    fileParallelism: false,
    env: {
      DATABASE_SYNCHRONIZE: 'false',
      AWS_S3_ENDPOINT:
        process.env.AWS_S3_ENDPOINT ?? 'http://localhost:9000',
      ACCESS_KEY_ID: process.env.ACCESS_KEY_ID ?? 'rustfsadmin',
      SECRET_ACCESS_KEY: process.env.SECRET_ACCESS_KEY ?? 'rustfsadmin',
    },
  },
});
