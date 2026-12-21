// Starts the database, API and website together. Add --mobile to start Expo as well.
import { execSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
execSync('node scripts/db.mjs start', { cwd: root, stdio: 'inherit' });
process.loadEnvFile(fileURLToPath(new URL('../.env', import.meta.url)));
const jobs = ['dev:api', 'dev:web', ...(process.argv.includes('--mobile') ? ['dev:mobile'] : [])];
const kids = jobs.map((j) => spawn(`npm run ${j}`, { cwd: root, stdio: 'inherit', shell: true }));
const stop = () => { for (const k of kids) k.kill(); process.exit(); };
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
console.log(`Website: http://localhost:${process.env.WEB_PORT || 3000}   API: http://localhost:${process.env.API_PORT || 4000}/health`);
