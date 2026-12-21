import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import { HttpError, config, db, errorHandler, origins } from './core';
import { account, auth } from './routes/auth';
import { family } from './routes/family';
import { admin, contact, device, geo } from './routes/platform';

const limit = (windowMin: number, max: number) =>
  rateLimit({ windowMs: windowMin * 60_000, limit: process.env.NODE_ENV === 'test' ? 10_000 : max, standardHeaders: true, legacyHeaders: false, handler: () => { throw new HttpError(429, 'RATE_LIMITED'); } });

export function createApp() {
  const app = express();
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'same-site' } }));
  app.use(cors({ origin: origins, credentials: true }));
  app.use(express.json({ limit: '600kb' }));
  app.use(cookieParser());
  app.use('/api', (_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });

  app.get('/health', async (_req, res) => {
    await db.$queryRaw`select 1`;
    const demoUser = config.DEMO_ENABLED
      ? await db.user.findFirst({
          where: { email: config.DEMO_EMAIL, isDemo: true },
          select: { id: true, parent: { select: { id: true } } },
        })
      : null;
    const demoChildCount = demoUser?.parent
      ? await db.child.count({ where: { parentId: demoUser.parent.id } })
      : 0;

    // Expose only safe readiness metadata. The build id makes stale Render deployments obvious.
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ok: true,
      service: 'safes360-api',
      build: process.env.RENDER_GIT_COMMIT?.slice(0, 7) ?? 'local',
      demoEnabled: config.DEMO_ENABLED,
      demoAccountFound: Boolean(demoUser),
      demoChildCount,
      demoReady: Boolean(demoUser?.parent && demoChildCount > 0),
    });
  });

  const credentials = limit(15, 30);
  for (const p of ['login', 'register', 'forgot-password', 'reset-password']) app.use(`/api/v1/auth/${p}`, credentials);
  app.use('/api/v1/auth', limit(15, 400), auth);
  app.use('/api/v1/account', account);
  app.use('/api/v1/geo', limit(1, 60), geo);
  app.post('/api/v1/contact', limit(60, 10), contact);
  app.use('/api/v1/device', limit(1, 600), device);
  app.use('/api/v1/admin', admin);
  app.use('/api/v1', limit(1, 900), family);
  app.use(() => { throw new HttpError(404, 'NOT_FOUND'); });
  app.use(errorHandler);
  return app;
}
