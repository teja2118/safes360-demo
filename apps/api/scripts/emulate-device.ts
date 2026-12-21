/**
 * Stands in for physical hardware to test the LIVE gateway end to end. Use it only with a test child.
 * 1. Register a device in the admin panel and pair it in Device Management.
 * 2. DEVICE_SERIAL=... DEVICE_SECRET=... npm run device:emulate -w @safes360/api
 */
import { SCENARIOS, buildTimeline, cumulative, pointAt } from '@safes360/shared';

const { DEVICE_SERIAL, DEVICE_SECRET, API_PORT = '4000' } = process.env;
if (!DEVICE_SERIAL || !DEVICE_SECRET) { console.error('Set DEVICE_SERIAL and DEVICE_SECRET first.'); process.exit(1); }
const route = SCENARIOS[0].route;
const cum = cumulative(route);
const { dist, speed } = buildTimeline(cum.at(-1)!, 0);
for (let t = 0, n = 0; t < dist.length; t += 10, n++) {
  const { point, heading } = pointAt(route, cum, dist[t]);
  const res = await fetch(`http://localhost:${API_PORT}/api/v1/device/telemetry`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Device ${DEVICE_SERIAL}:${DEVICE_SECRET}` },
    body: JSON.stringify({ recordedAt: new Date().toISOString(), gps: { lng: point[0], lat: point[1], accuracyM: 6, speedKmh: speed[t], heading }, pulse: { bpm: 100 + (n % 6) }, battery: { pct: Math.max(5, 90 - Math.floor(n / 10)) }, firmware: 'emulator-1' }),
  });
  console.log(res.status, JSON.stringify(await res.json()));
  if (!res.ok) process.exit(1);
  await new Promise((r) => setTimeout(r, 1000));
}
