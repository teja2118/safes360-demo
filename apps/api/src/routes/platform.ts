import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { HttpError, authenticate, config, db, logEvent, notFound, randomToken, requireRole, safeEqual, sha256 } from '../core';
import { deviceDTO } from '../dto';
import { geoProviderName, places, reverse, search, walkingRoute } from '../services/geo';
import { ingestDevice } from '../services/tracking';

const coord = z.object({ lat: z.coerce.number().min(-90).max(90), lng: z.coerce.number().min(-180).max(180) });
const lang = z.enum(['mk', 'en']).default('mk');

// ---------- maps (public, rate limited, holds no family data)
export const geo = Router();
geo.get('/search', async (req, res) => {
  const q = z.object({ q: z.string().trim().min(2).max(200), lang }).parse(req.query);
  res.json(await search(q.q, q.lang));
});
geo.get('/reverse', async (req, res) => {
  const q = coord.extend({ lang }).parse(req.query);
  res.json(await reverse(q.lat, q.lng, q.lang));
});
geo.post('/route', async (req, res) => {
  const p = z.tuple([z.number().min(-180).max(180), z.number().min(-90).max(90)]);
  const b = z.object({ from: p, to: p }).parse(req.body);
  res.json(await walkingRoute(b.from, b.to));
});
geo.get('/places', async (req, res) => {
  const q = z.object({ kind: z.enum(['school', 'hospital', 'emergency', 'public']), bbox: z.string().transform((s) => s.split(',').map(Number)).pipe(z.array(z.number()).length(4)) }).parse(req.query);
  const [w, s, e, n] = q.bbox;
  if (e - w > 0.25 || n - s > 0.25 || e <= w || n <= s) throw new HttpError(400, 'AREA_TOO_LARGE');
  res.json(await places(q.kind, q.bbox));
});
geo.get('/capabilities', (_req, res) => void res.json({ provider: geoProviderName, demo: config.DEMO_ENABLED }));

export const contact: RequestHandler = async (req, res) => {
  const b = z.object({ name: z.string().trim().min(2).max(100), email: z.email().max(200), subject: z.string().trim().min(2).max(120), message: z.string().trim().min(10).max(3000) }).parse(req.body);
  await db.contactMessage.create({ data: b });
  res.status(201).json({ ok: true });
};

// ---------- hardware gateway
export const device = Router();
const telemetry = z.object({
  recordedAt: z.iso.datetime({ offset: true }).transform((s) => new Date(s)),
  gps: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180), accuracyM: z.number().min(0).max(10_000).optional(), speedKmh: z.number().min(0).max(400).optional(), heading: z.number().min(0).max(360).optional() }).optional(),
  gpsSignal: z.enum(['GOOD', 'WEAK', 'LOST']).optional(),
  pulse: z.object({ bpm: z.number().int().min(20).max(250) }).optional(),
  pulseSensor: z.enum(['OK', 'ERROR']).optional(),
  battery: z.object({ pct: z.number().int().min(0).max(100), charging: z.boolean().optional() }).optional(),
  firmware: z.string().max(40).optional(),
  steps: z.number().int().min(0).max(10_000).optional(),
}).strict();

device.post('/telemetry', async (req, res) => {
  const [, serial, secret] = req.headers.authorization?.match(/^Device ([\w-]+):([\w-]+)$/) ?? [];
  const d = serial ? await db.device.findUnique({ where: { serial }, include: { child: true } }) : null;
  // Simulated devices have no secret, so demo data can never enter through the hardware gateway.
  if (!d || d.kind !== 'HARDWARE' || !d.secretHash || !safeEqual(d.secretHash, sha256(secret))) throw new HttpError(401, 'DEVICE_UNAUTHENTICATED');
  const t = telemetry.parse(req.body);
  const age = Date.now() - t.recordedAt.getTime();
  if (age < -120_000 || age > 86_400_000) throw new HttpError(400, 'BAD_TIMESTAMP');
  if (!d.child) throw new HttpError(409, 'NOT_PAIRED');
  res.status(202).json({ ok: true, events: await ingestDevice(d, d.child, t) });
});

// ---------- administration
export const admin = Router();
admin.use(authenticate, requireRole('ADMIN'));

admin.get('/overview', async (_req, res) => {
  const [parents, children, devices, connected, openTickets, errors] = await Promise.all([
    db.user.count({ where: { role: 'PARENT' } }), db.child.count(), db.device.count(), db.device.count({ where: { status: 'CONNECTED' } }),
    db.supportTicket.count({ where: { status: { not: 'RESOLVED' } } }), db.systemEvent.count({ where: { level: 'ERROR', createdAt: { gte: new Date(Date.now() - 86_400_000) } } }),
  ]);
  res.json({ parents, children, devices, connected, openTickets, errors });
});
admin.get('/parents', async (req, res) => {
  await logEvent('ADMIN_VIEW', 'Administrator viewed parent accounts', req.user.id);
  const rows = await db.user.findMany({ where: { role: 'PARENT' }, include: { parent: { include: { _count: { select: { children: true } } } } }, orderBy: { createdAt: 'desc' }, take: 200 });
  res.json(rows.map((u) => ({ id: u.id, email: u.email, fullName: u.parent?.fullName, children: u.parent?._count.children ?? 0, isDemo: u.isDemo, createdAt: u.createdAt })));
});
/** Names appear only when the parent has switched on support access. Location, pulse, birth date and photo are never returned. */
admin.get('/children', async (req, res) => {
  await logEvent('ADMIN_VIEW', 'Administrator viewed the masked child list', req.user.id);
  const rows = await db.child.findMany({ select: { id: true, name: true, shoeSize: true, createdAt: true, device: { select: { serial: true, status: true, kind: true } }, parent: { select: { user: { select: { settings: { select: { supportAccess: true } } } } } } }, orderBy: { createdAt: 'desc' }, take: 200 });
  res.json(rows.map((c) => {
    const granted = c.parent.user.settings?.supportAccess ?? false;
    return { id: c.id, granted, name: granted ? c.name : null, shoeSize: granted ? c.shoeSize : null, device: c.device, createdAt: c.createdAt };
  }));
});
admin.get('/devices', async (_req, res) => {
  res.json((await db.device.findMany({ orderBy: { createdAt: 'desc' }, take: 300 })).map((d) => ({ ...deviceDTO(d), childId: undefined, paired: !!d.childId, createdAt: d.createdAt })));
});
admin.post('/devices', async (req, res) => {
  const b = z.object({ serial: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{6,40}$/), name: z.string().trim().min(1).max(60).default('SafeS 360°'), shoeSize: z.number().int().min(15).max(45).nullable().default(null), firmware: z.string().max(40).nullable().default(null) }).parse(req.body);
  if (await db.device.findUnique({ where: { serial: b.serial } })) throw new HttpError(409, 'SERIAL_TAKEN');
  const secret = randomToken();
  const pairingCode = randomToken(6).replace(/[-_]/g, 'X').toUpperCase();
  const d = await db.device.create({ data: { ...b, kind: 'HARDWARE', secretHash: sha256(secret), pairingCodeHash: sha256(pairingCode) } });
  await logEvent('DEVICE_REGISTERED', `Device ${d.serial} registered`, req.user.id);
  res.status(201).json({ device: deviceDTO(d), secret, pairingCode }); // shown once, stored only as hashes
});
admin.patch('/devices/:id', async (req, res) => {
  const b = z.object({ name: z.string().trim().min(1).max(60), firmware: z.string().max(40).nullable(), shoeSize: z.number().int().min(15).max(45).nullable() }).partial().strict().parse(req.body);
  const { count } = await db.device.updateMany({ where: { id: req.params.id }, data: b });
  if (!count) throw notFound();
  await logEvent('DEVICE_UPDATED', 'Device record updated', req.user.id);
  res.json({ ok: true });
});
admin.delete('/devices/:id', async (req, res) => {
  const d = await db.device.findUnique({ where: { id: req.params.id } });
  if (!d) throw notFound();
  if (d.childId) throw new HttpError(409, 'DEVICE_IN_USE'); // only the family can release a paired shoe
  await db.device.delete({ where: { id: d.id } });
  await logEvent('DEVICE_DELETED', `Device ${d.serial} deleted`, req.user.id);
  res.json({ ok: true });
});
admin.get('/events', async (_req, res) => void res.json(await db.systemEvent.findMany({ orderBy: { createdAt: 'desc' }, take: 150 })));
admin.get('/tickets', async (_req, res) => {
  const rows = await db.supportTicket.findMany({ include: { user: { select: { email: true } } }, orderBy: { createdAt: 'desc' }, take: 200 });
  res.json(rows.map((t) => ({ id: t.id, subject: t.subject, message: t.message, status: t.status, email: t.user.email, createdAt: t.createdAt })));
});
admin.patch('/tickets/:id', async (req, res) => {
  const b = z.object({ status: z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED']) }).parse(req.body);
  const { count } = await db.supportTicket.updateMany({ where: { id: req.params.id }, data: b });
  if (!count) throw notFound();
  res.json({ ok: true });
});
admin.get('/messages', async (_req, res) => void res.json(await db.contactMessage.findMany({ orderBy: { createdAt: 'desc' }, take: 200 })));
