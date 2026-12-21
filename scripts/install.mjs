// Called by SETUP.bat: packages, settings, database, demo data and the website build. Safe to run again.
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const env = { ...process.env, NEXT_TELEMETRY_DISABLED: '1', npm_config_fund: 'false', npm_config_audit: 'false', npm_config_update_notifier: 'false' };
delete env.NODE_ENV; // "production" here would skip packages the build needs
const run = (c) => execSync(c, { cwd: root, stdio: 'inherit', env });
const step = (n, text) => console.log(`\n=== Step ${n} of 3: ${text}\n`);
const fail = (text) => { console.log(`\nSETUP DID NOT FINISH\n${text}\n`); process.exit(1); };

step(1, 'Downloading program packages (this is the slow part)');
const marker = join(root, '.data', 'packages-installed');
const lock = createHash('sha256').update(readFileSync(join(root, 'package-lock.json'))).digest('hex');
if (existsSync(marker) && readFileSync(marker, 'utf8') === lock && existsSync(join(root, 'node_modules'))) console.log('Already downloaded.');
else {
  try { run('npm ci'); } catch {
    console.log('\nThat did not work. Trying once more...\n');
    try { run('npm ci'); } catch { fail('The packages could not be downloaded. Check your internet connection, then run SETUP.bat again.'); }
  }
  mkdirSync(join(root, '.data'), { recursive: true });
  writeFileSync(marker, lock);
}

step(2, 'Creating your settings, database and demo data');
try { run('node scripts/setup.mjs'); } catch { fail('The database could not be prepared. If SafeS 360 is running, close it first. Details may be in the file .data\\pg.log'); }

step(3, 'Building the website');
try { run('npm run build'); } catch { fail('The website could not be built. Run SETUP.bat again.'); }
try { run('node scripts/db.mjs stop'); } catch { /* START.bat can use a running database too */ }

process.loadEnvFile(join(root, '.env'));
console.log(`
==============================================================
  SETUP IS COMPLETE. Now double-click START.bat

  Demo parent:   press the demo button on the login page
  Administrator: ${process.env.ADMIN_EMAIL}
  Password:      ${process.env.ADMIN_PASSWORD}
  (Made for this computer only. It is also in the .env file.)
==============================================================
`);
