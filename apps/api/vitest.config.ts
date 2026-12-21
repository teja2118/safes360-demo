import { existsSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

const env = new URL('../../.env', import.meta.url);
if (existsSync(env)) process.loadEnvFile(env);
const url = (process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL ?? '').replace(/\/safes360(\?|$)/, '/safes360_test$1');
export default defineConfig({ test: { env: { NODE_ENV: 'test', DATABASE_URL: url }, globalSetup: './test/setup.ts', fileParallelism: false, testTimeout: 20_000 } });
