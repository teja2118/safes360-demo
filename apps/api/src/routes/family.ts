import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { PLAYBACK_SPEEDS, SCENARIO_IDS, cumulative, notificationCategory, type LngLat, type NotificationType, type OverviewDTO, type SavedRouteDTO } from '@safes360/shared';
import { z } from 'zod';
import { HttpError, authenticate, db, logEvent, notFound, ownChild, randomToken, requireRole, safeEqual, sha256, releaseDevices } from '../core';
import { activityDTO, childDTO, deviceDTO, locationDTO, notificationDTO, pulseDTO, tripDTO, zoneDTO } from '../dto';
import { emitToParent } from '../realtime';
import { controlSimulation, dropSimulation, getSimulation, startSimulation } from '../services/simulation';
import { raise, resetMonitor } from '../services/tracking';

/** Everything a parent can do. Each child-scoped handler goes through ownChild() first. */
export const family = Router();
family.use(authenticate, requireRole('PARENT'));

const lat = z.number().min(-90).max(90);
const lng = z.number().min(-180).max(180);
const point = z.tuple([lng, lat]);
const path = z.array(point).min(2).max(5000);

// ---------- children
const childBody = z.object({
  name: z.string().trim().min(1).max(80),
  avatar: z.string().max(400_000).regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/).nullable(),
  dateOfBirth: z.iso.date().nullable().refine((d) => !d || (new Date(d) < new Date() && d > '1990-01-01')),
  shoeSize: z.number().int().min(15).max(45).nullable(),
  deviationM: z.number().int().min(20).max(1000),
  maxSpeedKmh: z.number().int().min(5).max(120),
  prolongedStopMin: z.number().int().min(1).max(120),
  lowBatteryPct: z.number().int().min(5).max(50),
  pulseMin: z.number().int().min(20).max(250).nullable(),
  pulseMax: z.number().int().min(20).max(250).nullable(),
}).partial().strict();
const dob = (d: string | null | undefined) => (d === undefined ? undefined : d === null ? null : new Date(d));

family.get('/children', async (req, res) => {
  res.json((await db.child.findMany({ where: { parentId: req.user.parentId! }, include: { device: true }, orderBy: { createdAt: 'asc' } })).map(childDTO));
});
family.post('/children', async (req, res) => {
  const b = childBody.required({ name: true }).parse(req.body);
  if ((await db.child.count({ where: { parentId: req.user.parentId! } })) >= 10) throw new HttpError(409, 'TOO_MANY');
  res.status(201).json(childDTO(await db.child.create({ data: { ...b, dateOfBirth: dob(b.dateOfBirth), parentId: req.user.parentId! }, include: { device: true } })));
});
family.patch('/children/:childId', async (req, res) => {
  const child = await ownChild(req);
  const b = childBody.parse(req.body);
  const [min, max] = [b.pulseMin === undefined ? child.pulseMin : b.pulseMin, b.pulseMax === undefined ? child.pulseMax : b.pulseMax];
  if (min != null && max != null && min >= max) throw new HttpError(400, 'PULSE_RANGE');
  const c = await db.child.update({ where: { id: child.id }, data: { ...b, dateOfBirth: dob(b.dateOfBirth) }, include: { device: true } });
  resetMonitor(child.id);
  res.json(childDTO(c));
});
family.delete('/children/:childId', async (req, res) => {
  const child = await ownChild(req);
  if (req.user.isDemo && (await db.child.count({ where: { parentId: child.parentId } })) === 1) throw new HttpError(403, 'DEMO_ACCOUNT');
  dropSimulation(child.id);
  await releaseDevices({ id: child.id });
  await db.child.delete({ where: { id: child.id } });
  await logEvent('CHILD_DELETED', 'Parent deleted a child profile and its data', req.user.id);
  res.json({ ok: true });
});

const modeOf = (c: { device: { kind: string } | null }): OverviewDTO['mode'] => (!c.device ? 'NO_DEVICE' : c.device.kind === 'HARDWARE' ? 'LIVE' : 'DEMO');
/** A child with hardware only ever sees hardware data as current, and a demo child only simulated data. */
const sourceOf = (c: { device: { kind: string } | null }) => (modeOf(c) === 'LIVE' ? 'DEVICE' as const : 'SIMULATED' as const);

family.get('/children/:childId/overview', async (req, res) => {
  const child = await ownChild(req);
  const where = { childId: child.id, source: sourceOf(child) };
  const [location, pulse, today, notes, trips] = await Promise.all([
    db.gpsLocation.findFirst({ where, orderBy: { recordedAt: 'desc' } }),
    db.pulseReading.findFirst({ where, orderBy: { recordedAt: 'desc' } }),
    db.activityRecord.findFirst({ where: { ...where, date: new Date(new Date().toISOString().slice(0, 10)) } }),
    db.notification.findMany({ where: { childId: child.id }, orderBy: { createdAt: 'desc' }, take: 5 }),
    db.routeHistory.findMany({ where: { childId: child.id }, orderBy: { startedAt: 'desc' }, take: 4 }),
  ]);
  const out: OverviewDTO = {
    child: childDTO(child), location: location && locationDTO(location), pulse: pulse && pulseDTO(pulse), today: today && activityDTO(today),
    notifications: notes.map((n) => notificationDTO(n, child.name)), trips: trips.map(tripDTO), mode: modeOf(child),
  };
  res.json(out);
});

family.get('/children/:childId/health', async (req, res) => {
  const child = await ownChild(req);
  const days = z.coerce.number().int().min(1).max(90).default(7).parse(req.query.days);
  const since = new Date(Date.now() - days * 86_400_000);
  const where = { childId: child.id, source: sourceOf(child) };
  const [pulses, range, activity] = await Promise.all([
    db.pulseReading.findMany({ where: { ...where, recordedAt: { gte: since } }, orderBy: { recordedAt: 'desc' }, take: 600 }),
    db.pulseReading.aggregate({ where: { ...where, recordedAt: { gte: since } }, _min: { bpm: true }, _max: { bpm: true }, _count: true }),
    db.activityRecord.findMany({ where: { ...where, date: { gte: since } }, orderBy: { date: 'asc' } }),
  ]);
  res.json({ pulses: pulses.reverse().map(pulseDTO), min: range._min.bpm, max: range._max.bpm, count: range._count, activity: activity.map(activityDTO), source: where.source });
});

// ---------- trips
family.get('/children/:childId/trips', async (req, res) => {
  const child = await ownChild(req);
  res.json((await db.routeHistory.findMany({ where: { childId: child.id }, orderBy: { startedAt: 'desc' }, take: 60 })).map(tripDTO));
});
family.delete('/children/:childId/trips/:id', async (req, res) => {
  const child = await ownChild(req);
  const { count } = await db.routeHistory.deleteMany({ where: { id: req.params.id, childId: child.id } });
  if (!count) throw notFound();
  res.json({ ok: true });
});

// ---------- safe zones
const zoneBody = z.object({ name: z.string().trim().min(1).max(60), type: z.enum(['HOME', 'SCHOOL', 'GRANDPARENTS', 'OTHER']), lat, lng, radiusM: z.number().int().min(50).max(5000), address: z.string().max(300).nullable().optional() }).strict();
family.get('/children/:childId/zones', async (req, res) => {
  const child = await ownChild(req);
  res.json((await db.safeZone.findMany({ where: { childId: child.id }, orderBy: { createdAt: 'asc' } })).map(zoneDTO));
});
family.post('/children/:childId/zones', async (req, res) => {
  const child = await ownChild(req);
  const b = zoneBody.parse(req.body);
  if ((await db.safeZone.count({ where: { childId: child.id } })) >= 30) throw new HttpError(409, 'TOO_MANY');
  const zone = await db.safeZone.create({ data: { ...b, childId: child.id } });
  resetMonitor(child.id);
  res.status(201).json(zoneDTO(zone));
});
family.patch('/children/:childId/zones/:id', async (req, res) => {
  const child = await ownChild(req);
  const data = zoneBody.partial().parse(req.body);
  const { count } = await db.safeZone.updateMany({ where: { id: req.params.id, childId: child.id }, data });
  if (!count) throw notFound();
  resetMonitor(child.id);
  res.json(zoneDTO(await db.safeZone.findUniqueOrThrow({ where: { id: req.params.id } })));
});
family.delete('/children/:childId/zones/:id', async (req, res) => {
  const child = await ownChild(req);
  const { count } = await db.safeZone.deleteMany({ where: { id: req.params.id, childId: child.id } });
  if (!count) throw notFound();
  resetMonitor(child.id);
  res.json({ ok: true });
});

// ---------- saved routes
const routeDTO = (r: { id: string; name: string; path: unknown; distanceM: number; isUsual: boolean }): SavedRouteDTO => ({ id: r.id, name: r.name, path: r.path as LngLat[], distanceM: r.distanceM, isUsual: r.isUsual });
family.get('/children/:childId/routes', async (req, res) => {
  const child = await ownChild(req);
  res.json((await db.route.findMany({ where: { childId: child.id }, orderBy: { createdAt: 'desc' } })).map(routeDTO));
});
family.post('/children/:childId/routes', async (req, res) => {
  const child = await ownChild(req);
  const b = z.object({ name: z.string().trim().min(1).max(80), path, isUsual: z.boolean().default(false) }).parse(req.body);
  if ((await db.route.count({ where: { childId: child.id } })) >= 30) throw new HttpError(409, 'TOO_MANY');
  if (b.isUsual) await db.route.updateMany({ where: { childId: child.id }, data: { isUsual: false } });
  const r = await db.route.create({ data: { childId: child.id, name: b.name, path: b.path, isUsual: b.isUsual, distanceM: cumulative(b.path).at(-1)! } });
  resetMonitor(child.id);
  res.status(201).json(routeDTO(r));
});
family.delete('/children/:childId/routes/:id', async (req, res) => {
  const child = await ownChild(req);
  const { count } = await db.route.deleteMany({ where: { id: req.params.id, childId: child.id } });
  if (!count) throw notFound();
  resetMonitor(child.id);
  res.json({ ok: true });
});

// ---------- simulation (demo mode)
family.get('/children/:childId/simulation', async (req, res) => {
  const child = await ownChild(req);
  res.json(getSimulation(child.id));
});
family.post('/children/:childId/simulation', async (req, res) => {
  const child = await ownChild(req);
  const b = z.union([z.object({ scenarioId: z.enum(SCENARIO_IDS) }), z.object({ route: path })]).parse(req.body);
  if ('route' in b && cumulative(b.route).at(-1)! > 60_000) throw new HttpError(400, 'ROUTE_TOO_LONG');
  res.status(201).json(await startSimulation(child, b));
});
family.post('/children/:childId/simulation/control', async (req, res) => {
  const child = await ownChild(req);
  const b = z.discriminatedUnion('action', [
    z.object({ action: z.enum(['pause', 'resume', 'stop', 'restart']) }),
    z.object({ action: z.literal('speed'), speed: z.literal([...PLAYBACK_SPEEDS]) }),
    z.object({ action: z.literal('seek'), tSec: z.number().min(0) }),
  ]).parse(req.body);
  res.json(await controlSimulation(child.id, b));
});
/** Lets the demo shoe report each kind of device problem, through the same notification path as hardware. */
family.post('/children/:childId/simulation/device-event', async (req, res) => {
  const child = await ownChild(req);
  const { kind } = z.object({ kind: z.enum(['LOW_BATTERY', 'GPS_LOST', 'GPS_RESTORED', 'CONNECTION_LOST', 'CONNECTION_RESTORED', 'SENSOR_PROBLEM', 'PULSE_UNUSUAL', 'RECHARGE']) }).parse(req.body);
  if (child.device?.kind !== 'SIMULATED') throw new HttpError(409, child.device ? 'HARDWARE_PAIRED' : 'NO_DEVICE');
  if (kind === 'PULSE_UNUSUAL' && child.pulseMax == null && child.pulseMin == null) throw new HttpError(409, 'PULSE_LIMITS_UNSET');
  const bpm = child.pulseMax != null ? child.pulseMax + 8 : child.pulseMin! - 5;
  const data: Prisma.DeviceUpdateInput = {
    LOW_BATTERY: { batteryPct: Math.max(3, child.lowBatteryPct - 2), charging: false }, GPS_LOST: { gpsSignal: 'LOST' as const }, GPS_RESTORED: { gpsSignal: 'GOOD' as const },
    CONNECTION_LOST: { status: 'DISCONNECTED' as const }, CONNECTION_RESTORED: { status: 'CONNECTED' as const, lastSeenAt: new Date() }, SENSOR_PROBLEM: { pulseSensor: 'ERROR' as const },
    PULSE_UNUSUAL: {}, RECHARGE: { batteryPct: 100, gpsSignal: 'GOOD' as const, pulseSensor: 'OK' as const, status: 'CONNECTED' as const, lastSeenAt: new Date() },
  }[kind];
  const device = await db.device.update({ where: { id: child.device.id }, data });
  if (kind === 'CONNECTION_LOST' || kind === 'CONNECTION_RESTORED') await db.deviceConnection.create({ data: { deviceId: device.id, childId: child.id, event: kind === 'CONNECTION_LOST' ? 'DISCONNECTED' : 'CONNECTED' } });
  if (kind === 'PULSE_UNUSUAL') await db.pulseReading.create({ data: { childId: child.id, bpm, source: 'SIMULATED' } });
  if (kind !== 'RECHARGE') await raise(child, kind, kind === 'LOW_BATTERY' ? { pct: device.batteryPct! } : kind === 'PULSE_UNUSUAL' ? { bpm } : {}, 'SIMULATED');
  emitToParent(child.parentId, 'device', deviceDTO(device));
  res.json(deviceDTO(device));
});

// ---------- devices
family.post('/children/:childId/device/demo', async (req, res) => {
  const child = await ownChild(req);
  if (child.device) throw new HttpError(409, 'ALREADY_PAIRED');
  const d = await db.device.create({
    data: {
      serial: `S360-DEMO-${randomToken(4).replace(/[-_]/g, 'X').toUpperCase()}`, name: 'SafeS 360° Demo', kind: 'SIMULATED', childId: child.id, status: 'CONNECTED', gpsSignal: 'GOOD', pulseSensor: 'OK',
      batteryPct: 86, firmware: 'demo-1.0', shoeSize: child.shoeSize, lastSeenAt: new Date(), connections: { create: { childId: child.id, event: 'PAIRED' } },
    },
  });
  res.status(201).json(deviceDTO(d));
});
family.post('/children/:childId/device/pair', async (req, res) => {
  const child = await ownChild(req);
  const b = z.object({ serial: z.string().trim().toUpperCase().max(40), pairingCode: z.string().trim().toUpperCase().max(40) }).parse(req.body);
  if (child.device) throw new HttpError(409, 'ALREADY_PAIRED');
  const d = await db.device.findUnique({ where: { serial: b.serial } });
  // One answer for every failure, so serial numbers cannot be probed.
  if (!d || d.kind !== 'HARDWARE' || d.childId || !d.pairingCodeHash || !safeEqual(d.pairingCodeHash, sha256(b.pairingCode))) throw new HttpError(400, 'PAIRING_FAILED');
  dropSimulation(child.id);
  const { count } = await db.device.updateMany({ where: { id: d.id, childId: null }, data: { childId: child.id } });
  if (!count) throw new HttpError(400, 'PAIRING_FAILED');
  await db.deviceConnection.create({ data: { deviceId: d.id, childId: child.id, event: 'PAIRED' } });
  await logEvent('DEVICE_PAIRED', `Device ${d.serial} paired`, req.user.id);
  resetMonitor(child.id);
  res.status(201).json(deviceDTO({ ...d, childId: child.id }));
});
family.delete('/children/:childId/device', async (req, res) => {
  const child = await ownChild(req);
  if (!child.device) throw notFound();
  dropSimulation(child.id);
  resetMonitor(child.id);
  await releaseDevices({ id: child.id });
  if (child.device.kind === 'HARDWARE') {
    await db.deviceConnection.create({ data: { deviceId: child.device.id, childId: child.id, event: 'UNPAIRED' } });
    await logEvent('DEVICE_UNPAIRED', `Device ${child.device.serial} unpaired`, req.user.id);
  }
  res.json({ ok: true });
});
family.get('/children/:childId/device/history', async (req, res) => {
  const child = await ownChild(req);
  if (!child.device) return void res.json({ connections: [], battery: [] });
  const [connections, battery] = await Promise.all([
    db.deviceConnection.findMany({ where: { deviceId: child.device.id, childId: child.id }, orderBy: { at: 'desc' }, take: 30, select: { id: true, event: true, at: true } }),
    db.batteryReading.findMany({ where: { deviceId: child.device.id }, orderBy: { recordedAt: 'desc' }, take: 60, select: { pct: true, recordedAt: true } }),
  ]);
  res.json({ connections, battery: battery.reverse() });
});

// ---------- notifications
family.get('/notifications', async (req, res) => {
  const q = z.object({ category: z.enum(['location', 'device', 'pulse']).optional(), unread: z.literal('true').optional() }).parse(req.query);
  const child = { parentId: req.user.parentId! };
  const [rows, unread] = await Promise.all([
    db.notification.findMany({ where: { child, ...(q.unread && { readAt: null }) }, include: { child: { select: { name: true } } }, orderBy: { createdAt: 'desc' }, take: 200 }),
    db.notification.count({ where: { child, readAt: null } }),
  ]);
  const items = rows.map((n) => notificationDTO(n, n.child.name)).filter((n) => !q.category || notificationCategory(n.type as NotificationType) === q.category);
  res.json({ items, unread });
});
family.post('/notifications/read', async (req, res) => {
  const b = z.object({ ids: z.array(z.string()).max(200).optional(), read: z.boolean().default(true) }).parse(req.body);
  await db.notification.updateMany({ where: { child: { parentId: req.user.parentId! }, ...(b.ids && { id: { in: b.ids } }) }, data: { readAt: b.read ? new Date() : null } });
  res.json({ ok: true });
});
family.delete('/notifications/:id', async (req, res) => {
  const { count } = await db.notification.deleteMany({ where: { id: req.params.id, child: { parentId: req.user.parentId! } } });
  if (!count) throw notFound();
  res.json({ ok: true });
});

// ---------- support
family.get('/tickets', async (req, res) => void res.json(await db.supportTicket.findMany({ where: { userId: req.user.id }, orderBy: { createdAt: 'desc' }, take: 20, select: { id: true, subject: true, status: true, createdAt: true } })));
family.post('/tickets', async (req, res) => {
  const b = z.object({ subject: z.string().trim().min(3).max(120), message: z.string().trim().min(10).max(3000) }).parse(req.body);
  const t = await db.supportTicket.create({ data: { ...b, userId: req.user.id } });
  res.status(201).json({ id: t.id, subject: t.subject, status: t.status, createdAt: t.createdAt });
});
