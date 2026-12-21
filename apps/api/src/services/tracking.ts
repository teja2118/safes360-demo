import { Prisma, type Child, type DataSource, type Device } from '@prisma/client';
import { SafetyMonitor, detectDeviceEvents, distanceM, notificationCategory, type EventParams, type LngLat, type MovementStatus, type NotificationType, type SafetyEvent } from '@safes360/shared';
import { db } from '../core';
import { deviceDTO, locationDTO, notificationDTO, pulseDTO, safetyOf, zoneDTO } from '../dto';
import { emitToParent } from '../realtime';

export type ChildWithDevice = Child & { device: Device | null };

/** Creates a notification (if the parent wants this category) and pushes it to every open client. */
export async function raise(child: Child, type: NotificationType, params: EventParams, source: DataSource, at?: { lat: number; lng: number }) {
  const parent = await db.parentProfile.findUnique({ where: { id: child.parentId }, include: { user: { include: { settings: true } } } });
  const s = parent?.user.settings;
  const wanted = { location: s?.notifyLocation, device: s?.notifyDevice, pulse: s?.notifyPulse }[notificationCategory(type)] ?? true;
  if (!wanted) return null;
  const n = await db.notification.create({ data: { childId: child.id, type, params, source, lat: at?.lat, lng: at?.lng } });
  const dto = notificationDTO(n, child.name);
  emitToParent(child.parentId, 'notification', dto);
  return dto;
}

export async function addActivity(childId: string, source: DataSource, distance: number, activeSec: number, steps: number | null) {
  const date = new Date(new Date().toISOString().slice(0, 10));
  await db.activityRecord.upsert({
    where: { childId_date_source: { childId, date, source } },
    create: { childId, date, source, distanceM: distance, activeSec, steps },
    update: { distanceM: { increment: distance }, activeSec: { increment: activeSec }, ...(steps != null && { steps: { increment: steps } }) },
  });
}

export interface Telemetry {
  recordedAt: Date;
  gps?: { lat: number; lng: number; accuracyM?: number; speedKmh?: number; heading?: number };
  gpsSignal?: 'GOOD' | 'WEAK' | 'LOST';
  pulse?: { bpm: number };
  pulseSensor?: 'OK' | 'ERROR';
  battery?: { pct: number; charging?: boolean };
  firmware?: string;
  steps?: number;
}

const monitors = new Map<string, SafetyMonitor>();
/** Called when zones, thresholds or the usual route change, so live tracking picks them up. */
export const resetMonitor = (childId: string) => monitors.delete(childId);

async function liveMonitor(child: Child) {
  const existing = monitors.get(child.id);
  if (existing) return existing;
  const [zones, usual, last] = await Promise.all([
    db.safeZone.findMany({ where: { childId: child.id } }),
    db.route.findFirst({ where: { childId: child.id, isUsual: true } }),
    db.gpsLocation.findFirst({ where: { childId: child.id, source: 'DEVICE' }, orderBy: { recordedAt: 'desc' } }),
  ]);
  const m = new SafetyMonitor({ zones: zones.map(zoneDTO), thresholds: safetyOf(child), expectedRoute: usual?.path as unknown as LngLat[] | undefined });
  // Restores inside/outside state after a restart, so an exit that spans the restart is still detected.
  if (last) m.process({ lat: last.lat, lng: last.lng, tSec: last.recordedAt.getTime() / 1000, speedKmh: null });
  monitors.set(child.id, m);
  return m;
}

/** Entry point for verified hardware data. Everything written here is labelled DEVICE. */
export async function ingestDevice(device: Device, child: Child, t: Telemetry) {
  const raised: NotificationType[] = [];
  const push = async (type: NotificationType, params: EventParams, at?: { lat: number; lng: number }) => { raised.push(type); await raise(child, type, params, 'DEVICE', at); };

  const lastPulse = t.pulse ? await db.pulseReading.findFirst({ where: { childId: child.id, source: 'DEVICE' }, orderBy: { recordedAt: 'desc' } }) : null;
  const gpsSignal = t.gpsSignal ?? (t.gps ? 'GOOD' : undefined);
  const pulseSensor = t.pulseSensor ?? (t.pulse ? 'OK' : undefined);
  const update = { batteryPct: t.battery?.pct, charging: t.battery?.charging, gpsSignal, pulseSensor, pulseBpm: t.pulse?.bpm };
  const events = detectDeviceEvents(device, update, safetyOf(child), lastPulse?.bpm ?? null);

  const newer = !device.lastFixAt || t.recordedAt > device.lastFixAt;
  const updated = await db.device.update({
    where: { id: device.id },
    data: {
      status: 'CONNECTED', lastSeenAt: new Date(), firmware: t.firmware, batteryPct: update.batteryPct, charging: update.charging, gpsSignal, pulseSensor,
      ...(t.gps && newer && { lastFixAt: t.recordedAt }), ...(t.pulse && { lastPulseAt: t.recordedAt }),
    },
  });
  if (device.status !== 'CONNECTED') await db.deviceConnection.create({ data: { deviceId: device.id, childId: child.id, event: 'CONNECTED' } });
  if (t.battery && t.battery.pct !== device.batteryPct) await db.batteryReading.create({ data: { deviceId: device.id, pct: t.battery.pct, charging: t.battery.charging, source: 'DEVICE', recordedAt: t.recordedAt } });
  for (const e of events) await push(e.type, e.params);

  if (t.pulse) {
    const p = await db.pulseReading.create({ data: { childId: child.id, bpm: t.pulse.bpm, source: 'DEVICE', recordedAt: t.recordedAt } });
    emitToParent(child.parentId, 'pulse', { childId: child.id, ...pulseDTO(p) });
  }
  if (t.steps) await addActivity(child.id, 'DEVICE', 0, 0, t.steps);

  if (t.gps) {
    const { gps } = t;
    const prev = await db.gpsLocation.findFirst({ where: { childId: child.id, source: 'DEVICE' }, orderBy: { recordedAt: 'desc' } });
    const moved = prev ? distanceM([prev.lng, prev.lat], [gps.lng, gps.lat]) : 0;
    const dt = prev ? (t.recordedAt.getTime() - prev.recordedAt.getTime()) / 1000 : 0;
    const speed = gps.speedKmh ?? (dt > 0 && dt < 300 ? (moved / dt) * 3.6 : null);
    const movement: MovementStatus = speed == null ? 'UNKNOWN' : speed < 0.8 ? 'STATIONARY' : speed > child.maxSpeedKmh ? 'FAST' : 'WALKING';
    const monitor = await liveMonitor(child);
    const safety = newer ? monitor.process({ lat: gps.lat, lng: gps.lng, tSec: t.recordedAt.getTime() / 1000, speedKmh: speed, accuracyM: gps.accuracyM }) : [];
    const tripId = newer ? await trackTrip(child, t.recordedAt, [gps.lng, gps.lat], moved, safety) : null;
    const loc = await db.gpsLocation.create({ data: { childId: child.id, tripId, lat: gps.lat, lng: gps.lng, speedKmh: speed, heading: gps.heading, accuracyM: gps.accuracyM, movement, source: 'DEVICE', recordedAt: t.recordedAt } });
    if (newer) {
      if (movement === 'WALKING' && dt < 300) await addActivity(child.id, 'DEVICE', moved, Math.round(dt), null);
      emitToParent(child.parentId, 'location', locationDTO(loc));
      for (const e of safety) await push(e.type, e.params, gps);
    }
  }
  emitToParent(child.parentId, 'device', deviceDTO(updated));
  return raised;
}

const STARTS = new Set<NotificationType>(['LEFT_HOME', 'LEFT_SCHOOL', 'LEFT_SAFE_ZONE']);
const ENDS = new Set<NotificationType>(['ARRIVED_HOME', 'ARRIVED_SCHOOL', 'ENTERED_SAFE_ZONE']);

/** A live trip opens when the child leaves a safe zone and closes on arrival in one. */
async function trackTrip(child: Child, at: Date, point: LngLat, moved: number, events: SafetyEvent[]) {
  let trip = await db.routeHistory.findFirst({ where: { childId: child.id, source: 'DEVICE', endedAt: null }, orderBy: { startedAt: 'desc' } });
  if (!trip && events.some((e) => STARTS.has(e.type))) trip = await db.routeHistory.create({ data: { childId: child.id, scenario: 'live', source: 'DEVICE', startedAt: at, path: [] } });
  if (!trip) return null;
  const ended = events.some((e) => ENDS.has(e.type));
  const path = [...(trip.path as unknown as LngLat[]), point];
  await db.routeHistory.update({
    where: { id: trip.id },
    data: {
      path, distanceM: path.length > 1 ? { increment: moved } : undefined, durationSec: Math.round((at.getTime() - trip.startedAt.getTime()) / 1000),
      events: [...(trip.events as unknown as SafetyEvent[]), ...events] as unknown as Prisma.InputJsonValue, ...(ended && { endedAt: at, completed: true }),
    },
  });
  return trip.id;
}
