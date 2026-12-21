// Regenerates packages/shared/src/demo-routes.json from OpenStreetMap walking data.
// The result is committed so the demo always has real street geometry, even with no routing service.
import { writeFileSync } from 'node:fs';

const BASE = process.env.OSRM_URL ?? 'https://routing.openstreetmap.de/routed-foot/route/v1/foot';
const HOME = [21.4163, 42.0003];
const SCHOOL = [21.4302, 41.9934];
const WAYPOINT = [21.4201, 41.9932]; // pulls the deviation route away from the usual one

async function route(...points) {
  const url = `${BASE}/${points.map((p) => p.join(',')).join(';')}?overview=full&geometries=geojson&steps=true&continue_straight=true`;
  const r = (await (await fetch(url, { headers: { 'User-Agent': 'demo-route-generator' } })).json()).routes[0];
  const streets = [...new Set(r.legs.flatMap((l) => l.steps.map((s) => s.name)).filter(Boolean))];
  return { distanceM: Math.round(r.distance), streets, coordinates: r.geometry.coordinates };
}
const homeToSchool = await route(HOME, SCHOOL);
const schoolToHome = await route(SCHOOL, HOME);
const deviated = await route(HOME, WAYPOINT, SCHOOL);
const out = { attribution: '© OpenStreetMap contributors (ODbL), routed with OSRM', homeToSchool, schoolToHome, deviated };
writeFileSync(new URL('../packages/shared/src/demo-routes.json', import.meta.url), JSON.stringify(out));
for (const [k, v] of Object.entries(out)) if (v.coordinates) console.log(k, v.distanceM, v.coordinates.length, v.coordinates[0], v.coordinates.at(-1), v.streets.join(' | '));
