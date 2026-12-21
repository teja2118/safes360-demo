// Called by START.bat: starts the database, API and website, opens the browser, and stops all of it on Enter.
import { exec, spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { connect } from 'node:net';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const at = (...p) => join(root, ...p);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const answers = (url) => fetch(url, { signal: AbortSignal.timeout(3000) }).then((r) => r.ok, () => false);
const busy = (port) => new Promise((done) => {
  const s = connect(Number(port), '127.0.0.1');
  s.on('connect', () => { s.destroy(); done(true); });
  s.on('error', () => done(false));
});

async function main() {
  if (!existsSync(at('.env')) || !existsSync(at('node_modules')) || !existsSync(at('apps', 'web', '.next', 'BUILD_ID'))) return 'SafeS 360 is not set up yet. Double-click SETUP.bat first.';
  process.loadEnvFile(at('.env'));
  const webPort = process.env.WEB_PORT || '3000', apiPort = process.env.API_PORT || '4000';
  const site = `http://localhost:${webPort}`, health = `http://127.0.0.1:${apiPort}/health`;
  const open = () => { if (!process.env.SAFES_NO_BROWSER) exec(process.platform === 'win32' ? `start "" "${site}"` : `${process.platform === 'darwin' ? 'open' : 'xdg-open'} ${site}`); };

  const pidFile = at('.data', 'running.pid');
  const alive = () => { try { process.kill(Number(readFileSync(pidFile, 'utf8')), 0); return true; } catch { return false; } };
  if (alive() && (await answers(health))) { console.log(`SafeS 360 is already running. Opening ${site}`); open(); await wait(1500); return; }
  for (const p of [webPort, apiPort]) if (await busy(p)) return `Another program is using port ${p}. Close it, or restart the computer, and try again.`;

  console.log('Starting the database...');
  if (spawnSync(process.execPath, [at('scripts', 'db.mjs'), 'start'], { stdio: 'inherit' }).status !== 0) return 'The database did not start. See the file .data\\pg.log';
  writeFileSync(pidFile, String(process.pid));

  const kids = [
    spawn(process.execPath, ['--env-file=../../.env', '--import', 'tsx', 'src/index.ts'], { cwd: at('apps', 'api'), stdio: ['ignore', 'inherit', 'inherit'] }),
    spawn(process.execPath, [at('node_modules', 'next', 'dist', 'bin', 'next'), 'start', '-p', webPort], { cwd: at('apps', 'web'), stdio: ['ignore', 'ignore', 'inherit'] }),
  ];
  let stopping = false;
  const stop = (code = 0) => {
    if (stopping) return;
    stopping = true;
    console.log('\nStopping SafeS 360...');
    for (const k of kids) k.kill();
    spawnSync(process.execPath, [at('scripts', 'db.mjs'), 'stop'], { stdio: 'ignore' });
    rmSync(pidFile, { force: true });
    process.exit(code);
  };
  for (const k of kids) k.on('exit', () => { if (!stopping) { console.log('\nA part of SafeS 360 stopped unexpectedly.'); stop(1); } });
  for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => stop());

  console.log('Starting the website...');
  const until = Date.now() + 120_000;
  while (!((await answers(health)) && (await answers(site)))) {
    if (Date.now() > until) { console.log('\nSafeS 360 did not start in time.'); stop(1); }
    await wait(700);
  }
  console.log(`
==============================================================
  SafeS 360 is running:  ${site}

  Keep this window open while you use it.
  To stop, click this window and press Enter.
==============================================================
`);
  open();
  process.stdin.once('data', () => stop());
}

const problem = await main();
if (problem) { console.log(`\n${problem}\n`); process.exitCode = 1; }
