import bcrypt from 'bcryptjs';
import { db } from '../src/core';
import { resetDemoData } from '../src/services/demo';

const { DEMO_EMAIL = 'demo@safes360.example', DEMO_PASSWORD, ADMIN_EMAIL = 'admin@safes360.example', ADMIN_PASSWORD } = process.env;
if (!DEMO_PASSWORD || !ADMIN_PASSWORD) throw new Error('Set DEMO_PASSWORD and ADMIN_PASSWORD in .env (npm run setup does this)');
const now = new Date();
const demo = await db.user.upsert({
  where: { email: DEMO_EMAIL }, update: { passwordHash: await bcrypt.hash(DEMO_PASSWORD, 12) },
  create: { email: DEMO_EMAIL, isDemo: true, passwordHash: await bcrypt.hash(DEMO_PASSWORD, 12), settings: { create: {} }, parent: { create: { fullName: 'Елена Петровска', termsAcceptedAt: now, childConsentAt: now } } },
  include: { parent: true },
});
await resetDemoData(demo.parent!.id);
await db.user.upsert({ where: { email: ADMIN_EMAIL }, update: { passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 12) }, create: { email: ADMIN_EMAIL, role: 'ADMIN', passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 12), settings: { create: {} } } });
console.log(`Seeded demo parent ${DEMO_EMAIL} and administrator ${ADMIN_EMAIL}. Passwords are in .env.`);
await db.$disconnect();
