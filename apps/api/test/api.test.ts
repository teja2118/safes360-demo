import { SCENARIOS, SimulationRunner, scenarioInput, DEFAULT_SAFETY, DEMO_ZONES, distanceToLineM } from '@safes360/shared';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { db } from '../src/core';
import { resetDemoData } from '../src/services/demo';
import { applyRetention, checkSilentDevices } from '../src/services/jobs';

const app = createApp();
const api = request(app);
const PW = 'Str0ng-Test-Pass';
const register = async (email: string) => {
  const r = await api.post('/api/v1/auth/register').send({ fullName: 'Test Parent', email, password: PW, acceptTerms: true, acceptChildConsent: true });
  return { token: r.body.accessToken as string, res: r };
};
const as = (token: string) => ({
  get: (p: string) => api.get(`/api/v1${p}`).auth(token, { type: 'bearer' }),
  post: (p: string, b: object = {}) => api.post(`/api/v1${p}`).auth(token, { type: 'bearer' }).send(b),
  patch: (p: string, b: object) => api.patch(`/api/v1${p}`).auth(token, { type: 'bearer' }).send(b),
  del: (p: string) => api.delete(`/api/v1${p}`).auth(token, { type: 'bearer' }),
});
let a: ReturnType<typeof as>, b: ReturnType<typeof as>, admin: ReturnType<typeof as>, childA: string, childB: string;

beforeAll(async () => {
  await db.user.deleteMany(); await db.device.deleteMany(); await db.systemEvent.deleteMany();
  a = as((await register('a@test.example')).token);
  b = as((await register('b@test.example')).token);
  const t = await register('admin@test.example');
  await db.user.update({ where: { email: 'admin@test.example' }, data: { role: 'ADMIN' } });
  admin = as(t.token);
  childA = (await a.post('/children', { name: 'Child A' })).body.id;
  childB = (await b.post('/children', { name: 'Child B' })).body.id;
});
afterAll(() => db.$disconnect());

describe('authentication', () => {
  it('stores only a password hash and never returns it', async () => {
    const u = await db.user.findUniqueOrThrow({ where: { email: 'a@test.example' } });
    expect(u.passwordHash).toMatch(/^\$2[aby]\$12\$/);
    expect(JSON.stringify((await a.get('/account')).body)).not.toContain('$2');
  });
  it('refuses weak passwords, missing consent, duplicates and wrong credentials', async () => {
    const base = { fullName: 'X Y', email: 'x@test.example', password: PW, acceptTerms: true, acceptChildConsent: true };
    expect((await api.post('/api/v1/auth/register').send({ ...base, password: 'short' })).status).toBe(400);
    expect((await api.post('/api/v1/auth/register').send({ ...base, acceptChildConsent: false })).status).toBe(400);
    expect((await register('A@test.example')).res.body.error.code).toBe('EMAIL_TAKEN');
    expect((await api.post('/api/v1/auth/login').send({ email: 'a@test.example', password: 'nope' })).status).toBe(401);
    expect((await api.post('/api/v1/auth/login').send({ email: 'none@test.example', password: 'nope' })).body.error.code).toBe('BAD_CREDENTIALS');
  });
  it('uses an httpOnly cookie for browsers and a body token for mobile', async () => {
    const web = await api.post('/api/v1/auth/login').send({ email: 'a@test.example', password: PW });
    expect(web.headers['set-cookie'][0]).toMatch(/HttpOnly.*SameSite=Strict/);
    expect(web.body.refreshToken).toBeUndefined();
    const mob = await api.post('/api/v1/auth/login').set('X-Client', 'mobile').send({ email: 'a@test.example', password: PW });
    const next = await api.post('/api/v1/auth/refresh').set('X-Client', 'mobile').send({ refreshToken: mob.body.refreshToken });
    expect(next.status).toBe(200);
    expect(next.body.refreshToken).not.toBe(mob.body.refreshToken);
  });
});

describe('access control', () => {
  it('requires a login for every family and admin endpoint', async () => {
    for (const p of ['/children', `/children/${childA}/overview`, `/children/${childA}/trips`, `/children/${childA}/simulation`, '/notifications', '/admin/parents', '/admin/children'])
      expect((await api.get(`/api/v1${p}`)).status, p).toBe(401);
  });
  it('hides one family from another', async () => {
    for (const p of ['overview', 'health', 'trips', 'zones', 'routes', 'simulation', 'device/history']) expect((await b.get(`/children/${childA}/${p}`)).status, p).toBe(404);
    expect((await b.patch(`/children/${childA}`, { name: 'x' })).status).toBe(404);
    expect((await b.del(`/children/${childA}`)).status).toBe(404);
    const zone = (await a.post(`/children/${childA}/zones`, { name: 'Z', type: 'OTHER', lat: 1, lng: 1, radiusM: 100 })).body.id;
    expect((await b.del(`/children/${childB}/zones/${zone}`)).status).toBe(404);
    expect((await a.del(`/children/${childA}/zones/${zone}`)).status).toBe(200);
  });
  it('keeps parents out of admin and admins out of child data', async () => {
    expect((await a.get('/admin/parents')).status).toBe(403);
    expect((await admin.get(`/children/${childA}/overview`)).status).toBe(403);
    const masked = (await admin.get('/admin/children')).body.find((c: { id: string }) => c.id === childA);
    expect(masked).toMatchObject({ granted: false, name: null });
    await a.patch('/account', { supportAccess: true });
    const open = (await admin.get('/admin/children')).body.find((c: { id: string }) => c.id === childA);
    expect(open.name).toBe('Child A');
    expect(Object.keys(open)).not.toEqual(expect.arrayContaining(['location']));
    await a.patch('/account', { supportAccess: false });
  });
});

describe('safe zones', () => {
  it('creates, edits and validates', async () => {
    const z = (await a.post(`/children/${childA}/zones`, { name: 'Home', type: 'HOME', lat: 42, lng: 21.4, radiusM: 150 })).body;
    expect((await a.patch(`/children/${childA}/zones/${z.id}`, { radiusM: 300 })).body.radiusM).toBe(300);
    expect((await a.patch(`/children/${childA}/zones/${z.id}`, { radiusM: 5 })).status).toBe(400);
    expect((await a.post(`/children/${childA}/zones`, { name: 'Bad', type: 'HOME', lat: 142, lng: 21.4, radiusM: 150 })).status).toBe(400);
    await a.del(`/children/${childA}/zones/${z.id}`);
  });
});

describe('simulation', () => {
  it('needs a demo shoe, then saves its route and real notifications, all marked simulated', async () => {
    expect((await a.post(`/children/${childA}/simulation`, { scenarioId: 'route-change' })).body.error.code).toBe('NO_DEVICE');
    expect((await a.post(`/children/${childA}/device/demo`)).status).toBe(201);
    const s = (await a.post(`/children/${childA}/simulation`, { scenarioId: 'route-change' })).body;
    expect(s.snapshot.status).toBe('running');
    expect((await a.post(`/children/${childA}/simulation/control`, { action: 'pause' })).body.snapshot.status).toBe('paused');
    expect((await a.post(`/children/${childA}/simulation/control`, { action: 'speed', speed: 3 })).status).toBe(400);
    const end = (await a.post(`/children/${childA}/simulation/control`, { action: 'seek', tSec: 1e9 })).body;
    expect(end.snapshot).toMatchObject({ status: 'finished', progress: 1 });
    const notes = (await a.get('/notifications')).body.items;
    expect(notes.map((n: { type: string }) => n.type).sort()).toEqual(['ARRIVED_SCHOOL', 'LEFT_HOME', 'ROUTE_DEVIATION']);
    expect(notes.every((n: { source: string }) => n.source === 'SIMULATED')).toBe(true);
    const [trip] = (await a.get(`/children/${childA}/trips`)).body;
    expect(trip).toMatchObject({ completed: true, source: 'SIMULATED', scenario: 'route-change' });
    expect(Math.max(...trip.path.map((p: [number, number]) => distanceToLineM(p, SCENARIOS[1].route)))).toBeLessThan(0.5);
    expect((await b.get('/notifications')).body.items).toEqual([]);
  });
  it('respects notification settings', async () => {
    await a.patch('/account', { notifyDevice: false });
    const before = (await a.get('/notifications')).body.items.length;
    await a.post(`/children/${childA}/simulation/device-event`, { kind: 'LOW_BATTERY' });
    expect((await a.get('/notifications')).body.items.length).toBe(before);
    await a.patch('/account', { notifyDevice: true });
    await a.post(`/children/${childA}/simulation/device-event`, { kind: 'GPS_LOST' });
    expect((await a.get('/notifications')).body.items[0].type).toBe('GPS_LOST');
  });
  it('marks notifications as read', async () => {
    await a.post('/notifications/read', {});
    expect((await a.get('/notifications')).body.unread).toBe(0);
  });
});

describe('hardware gateway', () => {
  let auth: string, serial: string;
  const send = (body: object, authorization = auth) => api.post('/api/v1/device/telemetry').set('Authorization', authorization).send({ recordedAt: new Date().toISOString(), ...body });
  it('registers, authenticates and pairs', async () => {
    const reg = (await admin.post('/admin/devices', { serial: 'S360-HW-0001' })).body;
    serial = reg.device.serial; auth = `Device ${serial}:${reg.secret}`;
    expect((await send({}, `Device ${serial}:wrong`)).status).toBe(401);
    expect((await send({ battery: { pct: 50 } })).body.error.code).toBe('NOT_PAIRED');
    expect((await b.post(`/children/${childB}/device/pair`, { serial, pairingCode: 'WRONG' })).body.error.code).toBe('PAIRING_FAILED');
    expect((await b.post(`/children/${childB}/device/pair`, { serial, pairingCode: reg.pairingCode })).status).toBe(201);
    expect((await a.post(`/children/${childA}/device/pair`, { serial, pairingCode: reg.pairingCode })).status).toBe(409);
  });
  it('turns hardware fixes into location, zone events and device alerts', async () => {
    await b.post(`/children/${childB}/zones`, { name: 'Home', type: 'HOME', lat: 42, lng: 21.4, radiusM: 150 });
    expect((await send({ gps: { lat: 42, lng: 21.4 }, battery: { pct: 60 } })).body.events).toEqual([]);
    expect((await send({ gps: { lat: 42.003, lng: 21.4, speedKmh: 4 }, battery: { pct: 18 } })).body.events.sort()).toEqual(['LEFT_HOME', 'LOW_BATTERY']);
    expect((await send({ gps: { lat: 42, lng: 21.4, speedKmh: 4 } })).body.events).toEqual(['ARRIVED_HOME']);
    const o = (await b.get(`/children/${childB}/overview`)).body;
    expect(o).toMatchObject({ mode: 'LIVE', location: { source: 'DEVICE' }, child: { device: { status: 'CONNECTED', batteryPct: 18 } } });
    expect(o.trips[0]).toMatchObject({ source: 'DEVICE', completed: true });
  });
  it('refuses to simulate a child who wears real hardware', async () => {
    expect((await b.post(`/children/${childB}/simulation`, { scenarioId: 'home-to-school' })).body.error.code).toBe('HARDWARE_PAIRED');
  });
  it('rejects bad timestamps and unknown fields', async () => {
    expect((await send({ recordedAt: '2001-01-01T00:00:00Z' })).body.error.code).toBe('BAD_TIMESTAMP');
    expect((await send({ isReal: true })).status).toBe(400);
  });
  it('reports a silent device once and its return once', async () => {
    const later = Date.now() + 6 * 60_000;
    await checkSilentDevices(later); await checkSilentDevices(later);
    const types = async () => (await b.get('/notifications')).body.items.map((n: { type: string }) => n.type);
    expect((await types()).filter((t: string) => t === 'CONNECTION_LOST')).toHaveLength(1);
    expect((await send({ battery: { pct: 18 } })).body.events).toEqual(['CONNECTION_RESTORED']);
  });
});

describe('privacy', () => {
  it('exports data without secrets and applies retention', async () => {
    const text = JSON.stringify((await b.get('/account/export')).body);
    expect(text).toContain('Child B');
    expect(text).not.toMatch(/secretHash|pairingCodeHash|passwordHash/);
    await applyRetention(Date.now() + 31 * 86_400_000);
    expect(await db.gpsLocation.count({ where: { childId: childB } })).toBe(0);
  });
  it('clears a real shoe when its child is deleted, ready for another family', async () => {
    const before = await db.device.findUniqueOrThrow({ where: { serial: 'S360-HW-0001' } });
    expect(before.batteryPct).toBe(18);
    expect((await b.del(`/children/${childB}`)).status).toBe(200);
    const d = await db.device.findUniqueOrThrow({ where: { serial: 'S360-HW-0001' } });
    expect(d).toMatchObject({ childId: null, batteryPct: null, lastSeenAt: null, lastFixAt: null, status: 'NEVER_CONNECTED' });
    expect(await db.batteryReading.count({ where: { deviceId: d.id } })).toBe(0);
  });
  it('deletes the account with all child data', async () => {
    expect((await a.post('/account/delete', { password: 'wrong' })).status).toBe(400);
    expect((await a.post('/account/delete', { password: PW })).status).toBe(200);
    expect(await db.child.count({ where: { id: childA } })).toBe(0);
    expect((await a.get('/account')).status).toBe(401);
  });
});

describe('demo data', () => {
  it('is internally consistent', async () => {
    const parent = await db.parentProfile.findFirstOrThrow({ where: { user: { email: 'b@test.example' } } });
    const child = await resetDemoData(parent.id);
    const trips = await db.routeHistory.findMany({ where: { childId: child.id } });
    const acts = await db.activityRecord.findMany({ where: { childId: child.id } });
    const sum = (xs: { distanceM: number }[]) => xs.reduce((n, x) => n + x.distanceM, 0);
    expect(trips.length).toBeGreaterThan(5);
    expect(sum(acts)).toBeCloseTo(sum(trips), 3);
    const r = new SimulationRunner(scenarioInput('home-to-school', DEMO_ZONES, DEFAULT_SAFETY));
    expect(r.snapshot()).toMatchObject({ batteryPct: 82, pulseBpm: 88 });
  });
});
