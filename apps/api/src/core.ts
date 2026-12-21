import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { PrismaClient } from '@prisma/client';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';

const bool = z.string().transform((v) => v === 'true');
const blank = (v: unknown) => (v === '' ? undefined : v);
export const config = z.object({
  DATABASE_URL: z.string(),
  API_PORT: z.coerce.number().default(Number(process.env.PORT) || 4000),
  WEB_ORIGIN: z.string().default('http://localhost:3000'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters. Run: npm run setup'),
  COOKIE_SECURE: bool.default(false),
  DEMO_ENABLED: bool.default(true),
  DEMO_EMAIL: z.string().default('demo@safes360.example'),
  GOOGLE_MAPS_SERVER_KEY: z.preprocess(blank, z.string().optional()),
  NOMINATIM_URL: z.string().default('https://nominatim.openstreetmap.org'),
  OSRM_URL: z.string().default('https://routing.openstreetmap.de/routed-foot/route/v1/foot'),
  OVERPASS_URL: z.string().default('https://overpass-api.de/api/interpreter'),
  GEO_USER_AGENT: z.string().default('family-map-prototype/0.1'),
}).parse(process.env);
export const origins = config.WEB_ORIGIN.split(',').map((s) => s.trim());

export const db = new PrismaClient();

/** `code` is stable and translated by the clients. */
export class HttpError extends Error {
  constructor(public status: number, public code: string, message = code) { super(message); }
}
export const notFound = () => new HttpError(404, 'NOT_FOUND');

export const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');
export const randomToken = (bytes = 32) => randomBytes(bytes).toString('base64url');
export function safeEqual(a: string, b: string) {
  const [x, y] = [Buffer.from(a), Buffer.from(b)];
  return x.length === y.length && timingSafeEqual(x, y);
}

export interface AuthUser { id: string; role: 'PARENT' | 'ADMIN'; isDemo: boolean; parentId: string | null }
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express { interface Request { user: AuthUser } }
}

export const signAccess = (userId: string) => jwt.sign({ sub: userId }, config.JWT_SECRET, { expiresIn: '15m', algorithm: 'HS256' });

/** The account is read on every request, so deleted users and role changes take effect at once. */
export async function verifyAccess(token: string | undefined): Promise<AuthUser> {
  let sub: string;
  try {
    sub = String((jwt.verify(token ?? '', config.JWT_SECRET, { algorithms: ['HS256'] }) as jwt.JwtPayload).sub);
  } catch { throw new HttpError(401, 'UNAUTHENTICATED'); }
  const u = await db.user.findUnique({ where: { id: sub }, include: { parent: { select: { id: true } } } });
  if (!u) throw new HttpError(401, 'UNAUTHENTICATED');
  return { id: u.id, role: u.role, isDemo: u.isDemo, parentId: u.parent?.id ?? null };
}

export const authenticate: RequestHandler = async (req, _res, next) => {
  req.user = await verifyAccess(req.headers.authorization?.match(/^Bearer (.+)$/)?.[1]);
  next();
};
export const requireRole = (role: AuthUser['role']): RequestHandler => (req, _res, next) => {
  if (req.user.role !== role) throw new HttpError(403, 'FORBIDDEN');
  next();
};
/** The shared demo account must stay usable for the next visitor. */
export const blockDemo: RequestHandler = (req, _res, next) => {
  if (req.user.isDemo) throw new HttpError(403, 'DEMO_ACCOUNT');
  next();
};

/** Ownership check used by every child-scoped endpoint. Answers 404 so other families' ids are not confirmed. */
export async function ownChild(req: Request, childId = String(req.params.childId)) {
  const child = await db.child.findFirst({ where: { id: childId, parentId: req.user.parentId ?? '-' }, include: { device: true } });
  if (!child) throw notFound();
  return child;
}

export const logEvent = (type: string, message: string, actorId?: string | null, level: 'INFO' | 'WARNING' | 'ERROR' = 'INFO') =>
  db.systemEvent.create({ data: { type, message, actorId, level } }).catch((e) => console.error('system event failed', e));

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) return void res.status(err.status).json({ error: { code: err.code, message: err.message } });
  if (err instanceof z.ZodError)
    return void res.status(400).json({ error: { code: 'VALIDATION', message: 'Invalid input', fields: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })) } });
  const status = (err as { status?: number }).status;
  if (status && status >= 400 && status < 500) return void res.status(status).json({ error: { code: 'BAD_REQUEST', message: 'Bad request' } });
  console.error(err);
  void logEvent('API_ERROR', err instanceof Error ? err.name : 'Unknown error', null, 'ERROR');
  res.status(500).json({ error: { code: 'INTERNAL', message: 'Something went wrong' } });
}

/** Demo shoes are deleted. Real shoes are unpaired and cleared, so the next family sees nothing from this one. */
export async function releaseDevices(child: { id: string } | { parentId: string }) {
  await db.device.deleteMany({ where: { kind: 'SIMULATED', child } });
  await db.batteryReading.deleteMany({ where: { device: { child } } });
  await db.device.updateMany({ where: { child }, data: { childId: null, status: 'NEVER_CONNECTED', gpsSignal: 'UNKNOWN', pulseSensor: 'UNKNOWN', lastFixAt: null, lastPulseAt: null, lastSeenAt: null, batteryPct: null } });
}
