import { db, logEvent } from '../core';
import { deviceDTO } from '../dto';
import { emitToParent } from '../realtime';
import { raise } from './tracking';

const OFFLINE_AFTER_MS = 5 * 60_000;
const PULSE_SILENT_MS = 15 * 60_000;

/** Hardware that has gone quiet is marked disconnected once, and the parent is told once. */
export async function checkSilentDevices(now = Date.now()) {
  const silent = await db.device.findMany({ where: { kind: 'HARDWARE', status: 'CONNECTED', lastSeenAt: { lt: new Date(now - OFFLINE_AFTER_MS) } }, include: { child: true } });
  for (const d of silent) {
    const updated = await db.device.update({ where: { id: d.id }, data: { status: 'DISCONNECTED', gpsSignal: 'UNKNOWN', pulseSensor: 'UNKNOWN' } });
    await db.deviceConnection.create({ data: { deviceId: d.id, childId: d.childId, event: 'DISCONNECTED' } });
    await logEvent('DEVICE_OFFLINE', `Device ${d.serial} stopped sending data`, null, 'WARNING');
    if (d.child) { await raise(d.child, 'CONNECTION_LOST', {}, 'DEVICE'); emitToParent(d.child.parentId, 'device', deviceDTO(updated)); }
  }
  const noPulse = await db.device.findMany({ where: { kind: 'HARDWARE', status: 'CONNECTED', pulseSensor: 'OK', lastPulseAt: { lt: new Date(now - PULSE_SILENT_MS) } }, include: { child: true } });
  for (const d of noPulse) {
    await db.device.update({ where: { id: d.id }, data: { pulseSensor: 'UNKNOWN' } });
    if (d.child) await raise(d.child, 'PULSE_STOPPED', {}, 'DEVICE');
  }
}

/** Deletes location, trip, pulse, activity and notification history older than each family's own retention setting. */
export async function applyRetention(now = Date.now()) {
  for (const u of await db.user.findMany({ where: { role: 'PARENT' }, include: { settings: true, parent: { include: { children: { select: { id: true } } } } } })) {
    const before = new Date(now - (u.settings?.retentionDays ?? 30) * 86_400_000);
    const childId = { in: u.parent?.children.map((c) => c.id) ?? [] };
    await db.$transaction([
      db.gpsLocation.deleteMany({ where: { childId, recordedAt: { lt: before } } }),
      db.routeHistory.deleteMany({ where: { childId, startedAt: { lt: before } } }),
      db.pulseReading.deleteMany({ where: { childId, recordedAt: { lt: before } } }),
      db.activityRecord.deleteMany({ where: { childId, date: { lt: before } } }),
      db.notification.deleteMany({ where: { childId, createdAt: { lt: before } } }),
    ]);
  }
  await db.refreshToken.deleteMany({ where: { expiresAt: { lt: new Date(now) } } });
}

export function startJobs() {
  const guard = (f: () => Promise<unknown>) => () => void f().catch((e) => console.error('job failed', e));
  setInterval(guard(checkSilentDevices), 60_000).unref();
  setInterval(guard(applyRetention), 6 * 3600_000).unref();
  guard(applyRetention)();
}
