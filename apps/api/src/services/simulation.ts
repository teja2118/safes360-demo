import { Prisma } from '@prisma/client';
import {
  DEMO_ZONES, SimulationRunner, distanceM, scenarioInput, type LngLat, type NotificationType, type PlaybackSpeed, type SafetyEvent, type ScenarioId, type SimulationStateDTO, type ZoneLike,
} from '@safes360/shared';
import { HttpError, db } from '../core';
import { deviceDTO, safetyOf, zoneDTO } from '../dto';
import { emitToParent } from '../realtime';
import { addActivity, raise, type ChildWithDevice } from './tracking';

/**
 * The simulated shoe. It runs on the server so web and mobile show the same walk, and everything it
 * writes is labelled SIMULATED. It refuses to run for a child who has real hardware paired.
 */
interface Session { child: ChildWithDevice; runner: SimulationRunner; tripId: string; lastTick: number; lastStored: number; lastSaved: number; busy: Promise<unknown> }
const sessions = new Map<string, Session>();
const TICK_MS = 250;
const STORE_EVERY_SEC = 15;
const EVICT_MS = 30 * 60_000;

export type SimulationCommand = { action: 'pause' | 'resume' | 'stop' | 'restart' } | { action: 'speed'; speed: PlaybackSpeed } | { action: 'seek'; tSec: number };

const stateOf = (s: Session): SimulationStateDTO => ({
  childId: s.child.id, tripId: s.tripId, snapshot: s.runner.snapshot(), route: s.runner.input.route, expected: s.runner.expected, zones: s.runner.input.zones, events: s.runner.events,
});
export const getSimulation = (childId: string) => { const s = sessions.get(childId); return s ? stateOf(s) : null; };

/** Built-in scenarios happen at a fixed place. If this child has no matching zone there, the demo zone stands in. */
function zonesFor(own: ZoneLike[]): ZoneLike[] {
  const missing = DEMO_ZONES.filter((d) => !own.some((z) => z.type === d.type && distanceM([z.lng, z.lat], [d.lng, d.lat]) < 400));
  return [...own, ...missing];
}

export async function startSimulation(child: ChildWithDevice, input: { scenarioId: ScenarioId } | { route: LngLat[] }) {
  if (!child.device) throw new HttpError(409, 'NO_DEVICE');
  if (child.device.kind !== 'SIMULATED') throw new HttpError(409, 'HARDWARE_PAIRED');
  const previous = sessions.get(child.id);
  if (previous) { previous.runner.stop(); await finish(previous); }

  const own = (await db.safeZone.findMany({ where: { childId: child.id } })).map(zoneDTO);
  const battery = child.device.batteryPct ?? 82;
  const runner = new SimulationRunner(
    'scenarioId' in input ? scenarioInput(input.scenarioId, zonesFor(own), safetyOf(child), battery)
      : { scenarioId: 'custom', route: input.route, zones: own, thresholds: safetyOf(child), batteryPct: battery, clockStart: '08:00' });
  const session: Session = { child, runner, tripId: await createTrip(child.id, runner), lastTick: Date.now(), lastStored: -1, lastSaved: 0, busy: Promise.resolve() };
  sessions.set(child.id, session);
  runner.start();
  const device = await db.device.update({ where: { id: child.device.id }, data: { status: 'CONNECTED', gpsSignal: 'GOOD', pulseSensor: 'OK', lastSeenAt: new Date(), lastFixAt: new Date() } });
  emitToParent(child.parentId, 'device', deviceDTO(device));
  emitToParent(child.parentId, 'simulation:state', stateOf(session));
  return stateOf(session);
}

const createTrip = async (childId: string, r: SimulationRunner) => (await db.routeHistory.create({
  data: { childId, scenario: r.input.scenarioId, source: 'SIMULATED', path: [r.input.route[0]], expectedPath: r.expected as unknown as Prisma.InputJsonValue },
})).id;

export async function controlSimulation(childId: string, cmd: SimulationCommand) {
  const s = sessions.get(childId);
  if (!s) throw new HttpError(409, 'NO_SIMULATION');
  const { runner } = s;
  s.lastTick = Date.now();
  let events: SafetyEvent[] = [];
  switch (cmd.action) {
    case 'pause': runner.pause(); break;
    case 'resume': runner.resume(); break;
    case 'stop': runner.stop(); break;
    case 'speed': runner.setSpeed(cmd.speed); break;
    case 'seek': events = runner.seek(cmd.tSec); s.lastStored = Math.min(s.lastStored, cmd.tSec); break;
    case 'restart':
      await finish(s);
      s.tripId = await createTrip(childId, runner);
      s.lastStored = -1;
      runner.restart();
      break;
  }
  await publish(s, events);
  if (runner.status === 'stopped' || runner.status === 'finished') await finish(s);
  else await saveTrip(s, false);
  emitToParent(s.child.parentId, 'simulation:state', stateOf(s));
  return stateOf(s);
}

async function publish(s: Session, events: SafetyEvent[]) {
  const snap = s.runner.snapshot();
  if (s.lastStored < 0 || snap.tSec - s.lastStored >= STORE_EVERY_SEC) {
    s.lastStored = snap.tSec;
    const { id: childId } = s.child;
    await Promise.all([
      db.gpsLocation.create({ data: { childId, tripId: s.tripId, lat: snap.lat, lng: snap.lng, speedKmh: snap.speedKmh, heading: snap.heading, accuracyM: 5, movement: snap.movement, source: 'SIMULATED' } }),
      db.pulseReading.create({ data: { childId, bpm: snap.pulseBpm, source: 'SIMULATED' } }),
      db.device.updateMany({ where: { childId, kind: 'SIMULATED' }, data: { batteryPct: snap.batteryPct, lastSeenAt: new Date(), lastFixAt: new Date() } }),
    ]);
  }
  for (const e of events) await raise(s.child, e.type as NotificationType, e.params, 'SIMULATED', e);
}

async function saveTrip(s: Session, ended: boolean) {
  const snap = s.runner.snapshot();
  await db.routeHistory.updateMany({
    where: { id: s.tripId, endedAt: null },
    data: {
      path: s.runner.travelled() as unknown as Prisma.InputJsonValue, events: s.runner.events as unknown as Prisma.InputJsonValue, distanceM: snap.travelledM,
      durationSec: Math.round(snap.tSec), ...(ended && { endedAt: new Date(), completed: s.runner.status === 'finished' }),
    },
  });
}

async function finish(s: Session) {
  const open = await db.routeHistory.findFirst({ where: { id: s.tripId, endedAt: null } });
  if (!open) return;
  await saveTrip(s, true);
  const snap = s.runner.snapshot();
  if (snap.travelledM > 1) await addActivity(s.child.id, 'SIMULATED', snap.travelledM, Math.round(snap.tSec), snap.steps);
}

async function tick(s: Session, now: number) {
  const elapsed = Math.min(2, (now - s.lastTick) / 1000);
  s.lastTick = now;
  const events = s.runner.advance(elapsed);
  emitToParent(s.child.parentId, 'simulation:tick', { childId: s.child.id, snapshot: s.runner.snapshot() });
  await publish(s, events);
  if (s.runner.status === 'finished') await finish(s);
  else if (events.length || now - s.lastSaved > 5000) { s.lastSaved = now; await saveTrip(s, false); }
  if (events.length || s.runner.status === 'finished') emitToParent(s.child.parentId, 'simulation:state', stateOf(s));
}

export function startSimulationLoop() {
  const timer = setInterval(() => {
    const now = Date.now();
    for (const [id, s] of sessions) {
      if (s.runner.status === 'running') s.busy = s.busy.then(() => tick(s, Date.now())).catch((e) => console.error('simulation tick failed', e));
      else if (now - s.lastTick > EVICT_MS) { sessions.delete(id); void finish(s); }
    }
  }, TICK_MS);
  timer.unref();
}
export const dropSimulation = (childId: string) => sessions.delete(childId);
