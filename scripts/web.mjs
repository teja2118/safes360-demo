// Runs the website on WEB_PORT from .env. Usage: node scripts/web.mjs dev|start
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
try { process.loadEnvFile(join(root, '.env')); } catch { /* defaults below */ }
const next = join(root, 'node_modules', 'next', 'dist', 'bin', 'next');
const kid = spawn(process.execPath, [next, process.argv[2] ?? 'dev', '-p', process.env.WEB_PORT || '3000'], { cwd: join(root, 'apps', 'web'), stdio: 'inherit' });
kid.on('exit', (code) => process.exit(code ?? 0));
