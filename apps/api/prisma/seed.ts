import bcrypt from 'bcryptjs';
import { db } from '../src/core';
import { resetDemoData } from '../src/services/demo';

const {
  DEMO_EMAIL = 'demo@safes360.example',
  DEMO_PASSWORD,
  ADMIN_EMAIL = 'admin@safes360.example',
  ADMIN_PASSWORD,
} = process.env;

if (!DEMO_PASSWORD || !ADMIN_PASSWORD) {
  throw new Error('DEMO_PASSWORD and ADMIN_PASSWORD must be set in the environment.');
}

try {
  // Create the shared demo parent once. On subsequent deploys, preserve any demo changes.
  let demo = await db.user.findUnique({
    where: { email: DEMO_EMAIL },
    include: { parent: true },
  });

  if (!demo) {
    demo = await db.user.create({
      data: {
        email: DEMO_EMAIL,
        isDemo: true,
        passwordHash: await bcrypt.hash(DEMO_PASSWORD, 12),
        settings: { create: {} },
        parent: {
          create: {
            fullName: 'Елена Петровска',
            termsAcceptedAt: new Date(),
            childConsentAt: new Date(),
          },
        },
      },
      include: { parent: true },
    });
  }

  if (!demo.isDemo || !demo.parent) {
    throw new Error('The configured demo account exists but is not a demo parent account.');
  }

  // A partially created demo account is repaired without deleting existing demo history.
  const childCount = await db.child.count({ where: { parentId: demo.parent.id } });
  if (childCount === 0) {
    await resetDemoData(demo.parent.id);
  }

  await db.user.upsert({
    where: { email: ADMIN_EMAIL },
    update: { passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 12) },
    create: {
      email: ADMIN_EMAIL,
      role: 'ADMIN',
      passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 12),
      settings: { create: {} },
    },
  });

  console.log(`Demo account ready: ${DEMO_EMAIL}`);
} finally {
  await db.$disconnect();
}
