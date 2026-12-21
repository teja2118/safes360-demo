import { createServer } from 'node:http';
import { createApp } from './app';
import { config, db } from './core';
import { attachRealtime } from './realtime';
import { startJobs } from './services/jobs';
import { startSimulationLoop } from './services/simulation';

await db.$connect();
// Simulations live in memory, so any left open by a restart are closed as unfinished.
await db.routeHistory.updateMany({ where: { source: 'SIMULATED', endedAt: null }, data: { endedAt: new Date() } });
const server = createServer(createApp());
attachRealtime(server);
startSimulationLoop();
startJobs();
server.listen(config.API_PORT, () => console.log(`SafeS 360 API on http://localhost:${config.API_PORT}`));
