// Called by START-MOBILE.bat: "browser" shows the app in the browser, "phone" prints a QR code for Expo Go.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const envFile = join(root, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);
const up = await fetch(`http://127.0.0.1:${process.env.API_PORT || 4000}/health`, { signal: AbortSignal.timeout(3000) }).then((r) => r.ok, () => false);
if (!up) {
  console.log('\nSafeS 360 is not running. Double-click START.bat first, wait for the website, then try again.\n');
  process.exitCode = 1;
} else {
  const port = process.env.MOBILE_PORT || '8081';
  const args = ['start', '--port', port];
  if (process.argv[2] === 'browser') {
    if (!process.env.SAFES_NO_BROWSER) args.push('--web');
    console.log(`\nThe app will open at http://localhost:${port}\nThe first time takes about a minute. Press Ctrl+C to stop.\n`);
  } else console.log('\nScan the QR code with the Expo Go app (Android) or the Camera app (iPhone).\nThe phone must use the same Wi-Fi as this computer. Press Ctrl+C to stop.\n');
  const kid = spawn(process.execPath, [join(root, 'node_modules', 'expo', 'bin', 'cli'), ...args], { cwd: join(root, 'apps', 'mobile'), stdio: 'inherit', env: { ...process.env, EXPO_NO_TELEMETRY: '1' } });
  kid.on('exit', (code) => process.exit(code ?? 0));
}
