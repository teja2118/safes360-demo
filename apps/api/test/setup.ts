import { execSync } from 'node:child_process';

export default function setup() {
  const url = (process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL ?? '').replace(/\/safes360(\?|$)/, '/safes360_test$1');
  if (!/_test(\?|$)/.test(url)) throw new Error('Tests refuse to run against a database whose name does not end in _test');
  execSync('npx prisma migrate deploy', { env: { ...process.env, DATABASE_URL: url }, stdio: 'pipe' });
}
