import type { Prisma } from '@prisma/client';
import { DEMO_HOME, DEMO_SCHOOL, SCENARIOS, SimulationRunner, TIME_SCALE, scenarioInput, type ScenarioId } from '@safes360/shared';
import { db } from '../core';
import { safetyOf, zoneDTO } from '../dto';

export const DEMO_CHILD = { name: 'Лука Петровски', dateOfBirth: new Date('2017-04-12'), shoeSize: 32 };
const json = (v: unknown) => v as Prisma.InputJsonValue;

/**
 * Rebuilds the demo family's data. Past days come from running the same simulation engine, so trips,
 * notifications, distances, steps and pulse values agree with each other.
 */
export async function resetDemoData(parentId: string) {
  await db.device.deleteMany({ where: { child: { parentId } } });
  await db.child.deleteMany({ where: { parentId } });
  const child = await db.child.create({
    data: {
      parentId, ...DEMO_CHILD, pulseMin: 60, pulseMax: 150, // example limits "chosen" by the demo parent
      zones: { create: [
        { name: 'Дом', type: 'HOME', lat: DEMO_HOME[1], lng: DEMO_HOME[0], radiusM: 150, address: 'Црвена Вода, Скопје' },
        { name: 'Училиште', type: 'SCHOOL', lat: DEMO_SCHOOL[1], lng: DEMO_SCHOOL[0], radiusM: 200, address: 'Македонија, Скопје (демо локација)' },
      ] },
      routes: { create: { name: 'Дом – Училиште', isUsual: true, path: json(SCENARIOS[0].route), distanceM: 1642 } },
    },
    include: { zones: true },
  });
  const now = Date.now();
  const device = await db.device.create({
    data: { serial: `S360-DEMO-${child.id.slice(-6).toUpperCase()}`, name: 'SafeS 360° Demo', kind: 'SIMULATED', childId: child.id, status: 'CONNECTED', gpsSignal: 'GOOD', pulseSensor: 'OK', batteryPct: 82, firmware: 'demo-1.0', shoeSize: 32, lastSeenAt: new Date(now), lastFixAt: new Date(now) },
  });
  await db.deviceConnection.create({ data: { deviceId: device.id, childId: child.id, event: 'PAIRED', at: new Date(now - 7 * 86_400_000) } });

  const zones = child.zones.map(zoneDTO);
  for (let daysAgo = 6; daysAgo >= 1; daysAgo--) {
    const date = new Date(now - daysAgo * 86_400_000);
    const battery = 100 - (6 - daysAgo) * 3;
    await db.batteryReading.create({ data: { deviceId: device.id, pct: battery, source: 'SIMULATED', recordedAt: date } });
    if ([0, 6].includes(date.getDay())) continue;
    const walks: [ScenarioId, number, number][] = [[daysAgo === 3 ? 'route-change' : 'home-to-school', 7, 30], ['leave-zone', 13, 10]];
    let [distance, active, steps] = [0, 0, 0];
    for (const [scenario, h, m] of walks) {
      const r = new SimulationRunner(scenarioInput(scenario, zones, safetyOf(child), battery));
      r.start();
      const at = new Date(date); at.setHours(h, m, 0, 0);
      const when = (tSec: number) => new Date(at.getTime() + tSec * 1000);
      const pulses: Prisma.PulseReadingCreateManyInput[] = [];
      const fixes: Omit<Prisma.GpsLocationCreateManyInput, 'tripId'>[] = [];
      while (r.status === 'running') {
        r.advance(60 / TIME_SCALE);
        const s = r.snapshot();
        pulses.push({ childId: child.id, bpm: s.pulseBpm, source: 'SIMULATED', recordedAt: when(s.tSec) });
        fixes.push({ childId: child.id, lat: s.lat, lng: s.lng, speedKmh: s.speedKmh, heading: s.heading, accuracyM: 5, movement: s.movement, source: 'SIMULATED', recordedAt: when(s.tSec) });
      }
      const s = r.snapshot();
      const trip = await db.routeHistory.create({
        data: { childId: child.id, scenario, source: 'SIMULATED', startedAt: at, endedAt: when(s.durationSec), distanceM: s.travelledM, durationSec: s.durationSec, completed: true, path: json(r.input.route), expectedPath: json(r.expected), events: json(r.events) },
      });
      await db.gpsLocation.createMany({ data: fixes.map((f) => ({ ...f, tripId: trip.id })) });
      await db.pulseReading.createMany({ data: pulses });
      await db.notification.createMany({ data: r.events.map((e) => ({ childId: child.id, type: e.type, params: e.params, lat: e.lat, lng: e.lng, source: 'SIMULATED' as const, createdAt: when(e.tSec), readAt: daysAgo > 1 ? when(e.tSec + 300) : null })) });
      distance += s.travelledM; active += s.durationSec; steps += s.steps;
    }
    await db.activityRecord.create({ data: { childId: child.id, date: new Date(date.toISOString().slice(0, 10)), distanceM: distance, activeSec: active, steps, source: 'SIMULATED' } });
  }
  // Today starts with the child at home, ready for the Home-to-School walk.
  await db.gpsLocation.create({ data: { childId: child.id, lat: DEMO_HOME[1], lng: DEMO_HOME[0], speedKmh: 0, accuracyM: 5, movement: 'STATIONARY', source: 'SIMULATED', recordedAt: new Date(now) } });
  await db.pulseReading.create({ data: { childId: child.id, bpm: 88, source: 'SIMULATED', recordedAt: new Date(now) } });
  await db.batteryReading.create({ data: { deviceId: device.id, pct: 82, source: 'SIMULATED', recordedAt: new Date(now) } });
  return child;
}
