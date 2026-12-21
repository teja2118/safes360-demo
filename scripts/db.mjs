// Runs a private PostgreSQL cluster for this project in .data/pg. It never touches an existing PostgreSQL server.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
try { process.loadEnvFile(join(root, '.env')); } catch { console.error('Missing .env. Run: npm run setup'); process.exit(1); }
const dataDir = join(root, '.data', 'pg');
const port = process.env.DB_PORT ?? '5433';
const win = process.platform === 'win32';

function binDir() {
  if (process.env.PG_BIN) return process.env.PG_BIN;
  const own = join(root, 'runtime', 'pgsql', 'bin'); // included in the shared Windows package
  if (existsSync(join(own, win ? 'initdb.exe' : 'initdb'))) return own;
  const bases = win ? ['C:/Program Files/PostgreSQL'] : ['/usr/lib/postgresql', '/opt/homebrew/opt', '/usr/local/opt'];
  for (const b of bases.filter(existsSync)) {
    const versions = readdirSync(b).filter((v) => /^(postgresql@)?\d+$/.test(v)).sort((a, z) => parseInt(z.replace(/\D/g, '')) - parseInt(a.replace(/\D/g, '')));
    for (const v of versions) if (existsSync(join(b, v, 'bin', win ? 'initdb.exe' : 'initdb'))) return join(b, v, 'bin');
  }
  console.error('PostgreSQL binaries were not found. Install PostgreSQL, set PG_BIN, or use: docker compose up -d');
  process.exit(1);
}
const bin = (n) => join(binDir(), win ? `${n}.exe` : n);
const running = () => existsSync(dataDir) && spawnSync(bin('pg_ctl'), ['status', '-D', dataDir]).status === 0;

export function start() {
  if (!existsSync(join(dataDir, 'PG_VERSION'))) {
    console.log('Creating the project database cluster…');
    mkdirSync(join(root, '.data'), { recursive: true });
    const pw = join(root, '.data', 'pw.tmp');
    writeFileSync(pw, process.env.DB_PASSWORD);
    try {
      execFileSync(bin('initdb'), ['-D', dataDir, '-U', 'safes360', '-A', 'scram-sha-256', `--pwfile=${pw}`, '-E', 'UTF8', '--locale=C'], { stdio: ['ignore', 'ignore', 'inherit'] });
    } finally { rmSync(pw, { force: true }); }
  }
  if (!running()) {
    const r = spawnSync(bin('pg_ctl'), ['start', '-w', '-D', dataDir, '-l', join(root, '.data', 'pg.log'), '-o', `-p ${port} -c listen_addresses=127.0.0.1`], { stdio: 'ignore' });
    if (r.status !== 0) { console.error('PostgreSQL did not start. See .data/pg.log'); process.exit(1); }
  }
  const env = { ...process.env, PGPASSWORD: process.env.DB_PASSWORD };
  const args = ['-h', '127.0.0.1', '-p', port, '-U', 'safes360'];
  for (const db of ['safes360', 'safes360_test']) {
    const found = execFileSync(bin('psql'), [...args, '-d', 'postgres', '-tAc', `select 1 from pg_database where datname='${db}'`], { env }).toString().trim();
    if (!found) execFileSync(bin('createdb'), [...args, db], { env });
  }
  console.log(`PostgreSQL is running on 127.0.0.1:${port}`);
}

const cmd = process.argv[2];
if (cmd === 'start') start();
else if (cmd === 'stop') { if (running()) spawnSync(bin('pg_ctl'), ['stop', '-D', dataDir, '-m', 'fast'], { stdio: 'inherit' }); else console.log('Not running.'); }
else if (cmd === 'status') console.log(running() ? `Running on port ${port}` : 'Stopped');
