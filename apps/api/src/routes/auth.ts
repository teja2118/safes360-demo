import bcrypt from 'bcryptjs';
import { Router, type Request, type Response } from 'express';
import type { UserDTO } from '@safes360/shared';
import { z } from 'zod';
import { HttpError, authenticate, blockDemo, config, db, logEvent, randomToken, requireRole, sha256, signAccess, releaseDevices } from '../core';
import { resetDemoData } from '../services/demo';
import { dropSimulation } from '../services/simulation';

export const auth = Router();
export const account = Router();

const COOKIE = 'safes360_refresh';
const REFRESH_MS = 30 * 86_400_000;
const cookie = { httpOnly: true, sameSite: 'strict', secure: config.COOKIE_SECURE, path: '/api/v1/auth' } as const;
const email = z.string().trim().toLowerCase().pipe(z.email().max(200));
/** bcrypt reads only the first 72 bytes, so longer passwords are refused instead of silently cut. */
const password = z.string().min(8).regex(/\p{L}/u).regex(/\d/).refine((p) => Buffer.byteLength(p) <= 72);
const DUMMY = bcrypt.hashSync('timing-equaliser', 12);

export async function userDTO(id: string): Promise<UserDTO> {
  const u = await db.user.findUniqueOrThrow({ where: { id }, include: { parent: true, settings: true } });
  const s = u.settings ?? (await db.userSettings.create({ data: { userId: id } }));
  const { userId: _omit, ...settings } = s;
  return { id: u.id, email: u.email, fullName: u.parent?.fullName ?? 'SafeS 360°', role: u.role, isDemo: u.isDemo, settings };
}

/** Browsers get the refresh token as an httpOnly cookie. The mobile app gets it in the body and keeps it in secure storage. */
async function startSession(req: Request, res: Response, userId: string, status = 200) {
  const token = randomToken();
  await db.refreshToken.create({ data: { userId, tokenHash: sha256(token), expiresAt: new Date(Date.now() + REFRESH_MS) } });
  const mobile = req.headers['x-client'] === 'mobile';
  if (!mobile) res.cookie(COOKIE, token, { ...cookie, maxAge: REFRESH_MS });
  res.status(status).json({ accessToken: signAccess(userId), user: await userDTO(userId), ...(mobile && { refreshToken: token }) });
}
const presented = (req: Request): string | undefined => (req.headers['x-client'] === 'mobile' ? req.body?.refreshToken : req.cookies?.[COOKIE]);

auth.post('/register', async (req, res) => {
  const b = z.object({ fullName: z.string().trim().min(2).max(100), email, password, acceptTerms: z.literal(true), acceptChildConsent: z.literal(true), language: z.enum(['mk', 'en']).default('mk') }).parse(req.body);
  if (await db.user.findUnique({ where: { email: b.email } })) throw new HttpError(409, 'EMAIL_TAKEN');
  const now = new Date();
  const u = await db.user.create({
    data: { email: b.email, passwordHash: await bcrypt.hash(b.password, 12), parent: { create: { fullName: b.fullName, termsAcceptedAt: now, childConsentAt: now } }, settings: { create: { language: b.language } } },
  });
  await logEvent('ACCOUNT_CREATED', 'Parent account created', u.id);
  await startSession(req, res, u.id, 201);
});

auth.post('/login', async (req, res) => {
  const b = z.object({ email, password: z.string().max(200) }).parse(req.body);
  const u = await db.user.findUnique({ where: { email: b.email } });
  const ok = await bcrypt.compare(b.password, u?.passwordHash ?? DUMMY);
  if (!u || !ok) throw new HttpError(401, 'BAD_CREDENTIALS');
  await startSession(req, res, u.id);
});

auth.post('/demo', async (req, res) => {
  const u = config.DEMO_ENABLED ? await db.user.findFirst({ where: { email: config.DEMO_EMAIL, isDemo: true } }) : null;
  if (!u) throw new HttpError(404, 'DEMO_UNAVAILABLE');
  await startSession(req, res, u.id);
});

auth.post('/refresh', async (req, res) => {
  const token = presented(req);
  const row = token ? await db.refreshToken.findUnique({ where: { tokenHash: sha256(token) } }) : null;
  if (!row || row.expiresAt < new Date()) { res.clearCookie(COOKIE, cookie); throw new HttpError(401, 'UNAUTHENTICATED'); }
  // Rotation: the old token is spent. A short grace period covers two tabs refreshing at the same moment.
  await db.refreshToken.update({ where: { id: row.id }, data: { expiresAt: new Date(Math.min(row.expiresAt.getTime(), Date.now() + 15_000)) } });
  await startSession(req, res, row.userId);
});

auth.post('/logout', async (req, res) => {
  const token = presented(req);
  if (token) await db.refreshToken.deleteMany({ where: { tokenHash: sha256(token) } });
  res.clearCookie(COOKIE, cookie).json({ ok: true });
});

auth.post('/forgot-password', async (req, res) => {
  const b = z.object({ email }).parse(req.body);
  const u = await db.user.findUnique({ where: { email: b.email } });
  if (u && !u.isDemo) {
    const token = randomToken();
    await db.passwordResetToken.create({ data: { userId: u.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 3600_000) } });
    // No email service is connected in the prototype. Outside production the link goes to the API console.
    if (process.env.NODE_ENV !== 'production') console.log(`[password reset] ${config.WEB_ORIGIN.split(',')[0]}/reset-password#${token}`);
  }
  res.json({ ok: true, emailDelivery: false }); // same answer whether or not the account exists
});

auth.post('/reset-password', async (req, res) => {
  const b = z.object({ token: z.string().min(20), password }).parse(req.body);
  const row = await db.passwordResetToken.findUnique({ where: { tokenHash: sha256(b.token) } });
  if (!row || row.usedAt || row.expiresAt < new Date()) throw new HttpError(400, 'RESET_INVALID');
  await db.$transaction([
    db.passwordResetToken.update({ where: { id: row.id }, data: { usedAt: new Date() } }),
    db.user.update({ where: { id: row.userId }, data: { passwordHash: await bcrypt.hash(b.password, 12) } }),
    db.refreshToken.deleteMany({ where: { userId: row.userId } }),
  ]);
  res.json({ ok: true });
});

account.use(authenticate);
account.get('/', async (req, res) => void res.json(await userDTO(req.user.id)));

account.patch('/', async (req, res) => {
  const b = z.object({
    fullName: z.string().trim().min(2).max(100), language: z.enum(['mk', 'en']), notifyLocation: z.boolean(), notifyDevice: z.boolean(), notifyPulse: z.boolean(),
    retentionDays: z.number().int().min(1).max(365), supportAccess: z.boolean(),
  }).partial().strict().parse(req.body);
  const { fullName, ...settings } = b;
  if (fullName && !req.user.isDemo) await db.parentProfile.updateMany({ where: { userId: req.user.id }, data: { fullName } });
  await db.userSettings.upsert({ where: { userId: req.user.id }, create: { userId: req.user.id, ...settings }, update: settings });
  res.json(await userDTO(req.user.id));
});

async function confirmPassword(userId: string, given: string) {
  const u = await db.user.findUniqueOrThrow({ where: { id: userId } });
  if (!(await bcrypt.compare(given, u.passwordHash))) throw new HttpError(400, 'WRONG_PASSWORD');
}

account.post('/password', blockDemo, async (req, res) => {
  const b = z.object({ current: z.string(), password }).parse(req.body);
  await confirmPassword(req.user.id, b.current);
  await db.user.update({ where: { id: req.user.id }, data: { passwordHash: await bcrypt.hash(b.password, 12) } });
  await db.refreshToken.deleteMany({ where: { userId: req.user.id } });
  await startSession(req, res, req.user.id);
});

account.get('/export', requireRole('PARENT'), async (req, res) => {
  const children = await db.child.findMany({
    where: { parentId: req.user.parentId! },
    include: { zones: true, routes: true, trips: true, locations: true, notifications: true, pulses: true, activities: true, device: { omit: { secretHash: true, pairingCodeHash: true } } },
  });
  res.setHeader('Content-Disposition', 'attachment; filename="safes360-export.json"');
  res.json({ exportedAt: new Date(), account: await userDTO(req.user.id), children });
});

account.delete('/history', requireRole('PARENT'), async (req, res) => {
  const child = { parentId: req.user.parentId! };
  await db.$transaction([
    db.gpsLocation.deleteMany({ where: { child } }), db.routeHistory.deleteMany({ where: { child } }), db.pulseReading.deleteMany({ where: { child } }),
    db.activityRecord.deleteMany({ where: { child } }), db.notification.deleteMany({ where: { child } }),
  ]);
  for (const c of await db.child.findMany({ where: child, select: { id: true } })) dropSimulation(c.id);
  await logEvent('HISTORY_DELETED', 'Parent deleted tracking history', req.user.id);
  res.json({ ok: true });
});

account.post('/reset-demo', async (req, res) => {
  if (!req.user.isDemo) throw new HttpError(403, 'FORBIDDEN');
  for (const c of await db.child.findMany({ where: { parentId: req.user.parentId! }, select: { id: true } })) dropSimulation(c.id);
  await resetDemoData(req.user.parentId!);
  res.json({ ok: true });
});

account.post('/delete', blockDemo, requireRole('PARENT'), async (req, res) => {
  const b = z.object({ password: z.string() }).parse(req.body);
  await confirmPassword(req.user.id, b.password);
  for (const c of await db.child.findMany({ where: { parentId: req.user.parentId! }, select: { id: true } })) dropSimulation(c.id);
  await releaseDevices({ parentId: req.user.parentId! });
  await db.user.delete({ where: { id: req.user.id } });
  await logEvent('ACCOUNT_DELETED', 'Parent deleted their account and all child data');
  res.clearCookie(COOKIE, cookie).json({ ok: true });
});
