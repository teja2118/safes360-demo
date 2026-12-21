// One-time setup: .env with random secrets, database, migrations and demo data. Safe to run again.
import { execSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { connect } from 'node:net';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const envFile = join(root, '.env');
const busy = (port) => new Promise((done) => {
  const s = connect(port, '127.0.0.1');
  s.on('connect', () => { s.destroy(); done(true); });
  s.on('error', () => done(false));
});
const freePort = async (port) => { while (await busy(port)) port++; return port; };
if (!existsSync(envFile)) {
  // The usual ports, or the next free ones when another program already uses them.
  const [dbPort, apiPort, webPort, mobilePort] = await Promise.all([5433, 4000, 3000, 8081].map(freePort));
  const secret = (n) => randomBytes(n).toString('base64url');
  const db = secret(18);
  const set = {
    DB_PORT: dbPort, API_PORT: apiPort, WEB_PORT: webPort, MOBILE_PORT: mobilePort,
    WEB_ORIGIN: `http://localhost:${webPort},http://localhost:${mobilePort}`, NEXT_PUBLIC_API_URL: `http://localhost:${apiPort}`,
    DB_PASSWORD: db, DATABASE_URL: `postgresql://safes360:${db}@127.0.0.1:${dbPort}/safes360?schema=public`, JWT_SECRET: secret(48), DEMO_PASSWORD: `Demo-${secret(9)}`, ADMIN_PASSWORD: `Admin-${secret(12)}` };
  let text = readFileSync(join(root, '.env.example'), 'utf8');
  for (const [k, v] of Object.entries(set)) text = text.replace(new RegExp(`^${k}=.*$`, 'm'), () => `${k}=${v}`);
  writeFileSync(envFile, text);
  console.log('Created .env with fresh secrets. The demo and admin passwords are in that file.');
}
const run = (c) => execSync(c, { cwd: root, stdio: 'inherit' });
// On Windows a running API locks the database client, so regenerating it would fail halfway.
process.loadEnvFile(envFile);
const apiRunning = await fetch(`http://127.0.0.1:${process.env.API_PORT || 4000}/health`, { signal: AbortSignal.timeout(2000) }).then(() => true, () => false);
if (apiRunning) {
  console.log('The API is running. Stop it first (Ctrl+C in its terminal), then run setup again.');
  process.exitCode = 1;
} else {
  run('node scripts/db.mjs start');
  run('npm run db:generate -w @safes360/api');
  run('npm run db:migrate');
  run('npm run db:seed');
  console.log('\nReady. Start the platform with: npm run dev');
}
