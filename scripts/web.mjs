// Run the website on Render's PORT, or WEB_PORT locally. Usage: node scripts/web.mjs dev|start
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
try { process.loadEnvFile(join(root, '.env')); } catch { /* local .env is optional in hosted environments */ }
const next = join(root, 'node_modules', 'next', 'dist', 'bin', 'next');
const port = process.env.PORT || process.env.WEB_PORT || '3000';
const kid = spawn(process.execPath, [next, process.argv[2] ?? 'dev', '-p', port, '-H', '0.0.0.0'], { cwd: join(root, 'apps', 'web'), stdio: 'inherit' });
kid.on('exit', (code) => process.exit(code ?? 0));
