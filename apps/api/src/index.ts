import { createServer } from 'node:http';
import bcrypt from 'bcryptjs';
import { createApp } from './app';
import { config, db } from './core';
import { attachRealtime } from './realtime';
import { startJobs } from './services/jobs';
import { startSimulationLoop } from './services/simulation';
import { resetDemoData } from './services/demo';

async function ensureDemoAccount() {
  if (!config.DEMO_ENABLED) return;

  const email = config.DEMO_EMAIL;
  const existing = await db.user.findUnique({
    where: { email },
    include: { parent: true },
  });

  let parentId = existing?.parent?.id;

  if (!existing) {
    const password = process.env.DEMO_PASSWORD;
    if (!password) {
      throw new Error('DEMO_PASSWORD is required when DEMO_ENABLED=true.');
    }
    const now = new Date();
    const created = await db.user.create({
      data: {
        email,
        isDemo: true,
        passwordHash: await bcrypt.hash(password, 12),
        settings: { create: {} },
        parent: {
          create: {
            fullName: 'Елена Петровска',
            termsAcceptedAt: now,
            childConsentAt: now,
          },
        },
      },
      include: { parent: true },
    });
    parentId = created.parent?.id;
    console.log('Created the shared SafeS 360 demo account.');
  } else if (!existing.isDemo || !existing.parent) {
    throw new Error('DEMO_EMAIL exists but is not configured as a demo parent account.');
  }

  if (!parentId) {
    throw new Error('Could not create or locate the demo parent profile.');
  }

  const childCount = await db.child.count({ where: { parentId } });
  if (childCount === 0) {
    await resetDemoData(parentId);
    console.log('Created the SafeS 360 demo child and simulated data.');
  }

  console.log(`Demo account ready: ${email}`);
}

await db.$connect();
await ensureDemoAccount();

// Any simulations left open by a restart are closed as unfinished.
await db.routeHistory.updateMany({ where: { source: 'SIMULATED', endedAt: null }, data: { endedAt: new Date() } });
const server = createServer(createApp());
attachRealtime(server);
startSimulationLoop();
startJobs();
server.listen(config.API_PORT, '0.0.0.0', () => console.log(`SafeS 360 API listening on port ${config.API_PORT}`));
