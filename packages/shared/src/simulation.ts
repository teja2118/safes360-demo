import demo from './demo-routes.json';
import { cumulative, pointAt, sliceFrom, sliceTo, type LngLat } from './geo';
import { SafetyMonitor } from './safety';
import type { MovementStatus, SafetyEvent, SafetyThresholds, ZoneLike } from './types';

interface StoredRoute { distanceM: number; streets: string[]; coordinates: LngLat[] }
export const DEMO_ROUTES = demo as unknown as { attribution: string; homeToSchool: StoredRoute; schoolToHome: StoredRoute; deviated: StoredRoute };
const H = DEMO_ROUTES.homeToSchool.coordinates;
const BACK = DEMO_ROUTES.schoolToHome.coordinates;
export const DEMO_HOME: LngLat = H[0];
export const DEMO_SCHOOL: LngLat = H[H.length - 1];

export const DEMO_ZONES: ZoneLike[] = [
  { id: 'demo-home', name: 'Дом', type: 'HOME', lat: DEMO_HOME[1], lng: DEMO_HOME[0], radiusM: 150 },
  { id: 'demo-school', name: 'Училиште', type: 'SCHOOL', lat: DEMO_SCHOOL[1], lng: DEMO_SCHOOL[0], radiusM: 200 },
];

/** At playback speed 1x, one real second shows this many simulated seconds. */
export const TIME_SCALE = 15;
export const PLAYBACK_SPEEDS = [0.5, 1, 2] as const;
export type PlaybackSpeed = (typeof PLAYBACK_SPEEDS)[number];
const WALK_KMH = 4.8;
const STRIDE_M = 0.58;

export const SCENARIO_IDS = ['home-to-school', 'route-change', 'school-arrival', 'leave-zone', 'unusual-movement'] as const;
export type ScenarioId = (typeof SCENARIO_IDS)[number];

export interface SpeedProfile {
  baseKmh?: number;
  /** Positions are fractions of the total route length. */
  stops?: { at: number; seconds: number }[];
  bursts?: { from: number; to: number; kmh: number }[];
}
export interface Scenario {
  id: ScenarioId; title: { mk: string; en: string }; description: { mk: string; en: string };
  route: LngLat[]; expected: LngLat[]; startFraction: number; clockStart: string; profile: SpeedProfile;
}

export const SCENARIOS: Scenario[] = [
  {
    id: 'home-to-school', title: { mk: 'Од дома до училиште', en: 'Home to school' },
    description: { mk: 'Детето оди по вообичаената рута од дома до училиште.', en: 'The child walks the usual route from home to school.' },
    route: H, expected: H, startFraction: 0, clockStart: '07:30', profile: { stops: [{ at: 0.48, seconds: 35 }] },
  },
  {
    id: 'route-change', title: { mk: 'Детето ја менува рутата', en: 'Child changes route' },
    description: { mk: 'Детето скршнува од очекуваната рута и се активира предупредување.', en: 'The child leaves the expected route and a warning is raised.' },
    route: DEMO_ROUTES.deviated.coordinates, expected: H, startFraction: 0, clockStart: '07:30', profile: {},
  },
  {
    id: 'school-arrival', title: { mk: 'Пристигнување во училиште', en: 'Child arrives at school' },
    description: { mk: 'Последниот дел од патот, до влез во безбедната зона на училиштето.', en: 'The final stretch, up to entering the school safe zone.' },
    route: H, expected: H, startFraction: 0.68, clockStart: '07:44', profile: {},
  },
  {
    id: 'leave-zone', title: { mk: 'Напушта училиште и оди дома', en: 'Leaves the school zone for home' },
    description: { mk: 'Детето ја напушта зоната на училиштето и тргнува кон дома.', en: 'The child leaves the school zone and heads home.' },
    route: BACK, expected: BACK, startFraction: 0, clockStart: '13:10', profile: {},
  },
  {
    id: 'unusual-movement', title: { mk: 'Невообичаено движење', en: 'Unusual movement' },
    description: { mk: 'Ненадејно брзо движење, па подолго застанување. Праговите ги одредува родителот.', en: 'Sudden fast movement, then a long stop. The parent sets the thresholds.' },
    route: H, expected: H, startFraction: 0, clockStart: '07:30',
    profile: { bursts: [{ from: 0.3, to: 0.55, kmh: 32 }], stops: [{ at: 0.56, seconds: 420 }] },
  },
];

export interface SimulationInput {
  scenarioId: ScenarioId | 'custom';
  route: LngLat[]; expected?: LngLat[] | null; zones: ZoneLike[]; thresholds: SafetyThresholds;
  startFraction?: number; clockStart?: string; profile?: SpeedProfile; batteryPct?: number;
}
export type SimulationStatus = 'ready' | 'running' | 'paused' | 'finished' | 'stopped';

export interface SimulationSnapshot {
  status: SimulationStatus; scenarioId: ScenarioId | 'custom'; speed: PlaybackSpeed;
  tSec: number; durationSec: number; clock: string; totalM: number; travelledM: number; remainingM: number; progress: number;
  lat: number; lng: number; heading: number; speedKmh: number; movement: MovementStatus; pulseBpm: number; batteryPct: number; steps: number;
}

/** Per-second distance and speed along the route. Deterministic: the same input always gives the same walk. */
export function buildTimeline(totalM: number, startM: number, profile: SpeedProfile = {}) {
  const dist = [startM];
  const speed = [0];
  const stops = (profile.stops ?? []).map((s) => ({ d: s.at * totalM, s: s.seconds })).filter((s) => s.d > startM).sort((a, b) => a.d - b.d);
  let d = startM;
  while (d < totalM && dist.length < 48 * 3600) {
    const f = d / totalM;
    const burst = (profile.bursts ?? []).find((b) => f >= b.from && f < b.to);
    const t = dist.length;
    const kmh = (burst?.kmh ?? profile.baseKmh ?? WALK_KMH) * (1 + 0.07 * Math.sin(t / 11) + 0.04 * Math.sin(t / 4.3));
    let next = Math.min(totalM, d + kmh / 3.6);
    const stop = stops[0] && stops[0].d <= next ? stops.shift()! : null;
    if (stop) next = Math.max(d, stop.d);
    d = next;
    dist.push(d);
    speed.push(kmh);
    if (stop) for (let i = 0; i < stop.s; i++) { dist.push(d); speed.push(0); }
  }
  return { dist, speed };
}

export class SimulationRunner {
  status: SimulationStatus = 'ready';
  speed: PlaybackSpeed = 1;
  tSec = 0;
  readonly events: SafetyEvent[] = [];
  readonly cum: number[];
  readonly durationSec: number;
  readonly input: SimulationInput;
  private readonly timeline: { dist: number[]; speed: number[] };
  private readonly emitted = new Set<string>();
  private monitor!: SafetyMonitor;
  private processed = -1;

  constructor(input: SimulationInput) {
    this.input = input;
    if (input.route.length < 2) throw new Error('A route needs at least two points');
    this.cum = cumulative(input.route);
    if (this.totalM < 1) throw new Error('The route has no length');
    this.timeline = buildTimeline(this.totalM, (input.startFraction ?? 0) * this.totalM, input.profile);
    this.durationSec = this.timeline.dist.length - 1;
    this.resetMonitor();
    this.catchUp();
  }

  get totalM() { return this.cum[this.cum.length - 1]; }
  get expected() { return this.input.expected ?? this.input.route; }

  start() { if (this.status === 'ready' || this.status === 'paused') this.status = 'running'; }
  pause() { if (this.status === 'running') this.status = 'paused'; }
  resume() { if (this.status === 'paused') this.status = 'running'; }
  stop() { if (this.status !== 'finished') this.status = 'stopped'; }
  setSpeed(s: PlaybackSpeed) { this.speed = s; }

  restart() {
    this.tSec = 0;
    this.events.length = 0;
    this.emitted.clear();
    this.resetMonitor();
    this.catchUp();
    this.status = 'running';
  }

  /** Moves the simulation forward by elapsed real time and returns newly detected events. */
  advance(realSec: number): SafetyEvent[] {
    if (this.status !== 'running') return [];
    this.tSec = Math.min(this.durationSec, this.tSec + realSec * TIME_SCALE * this.speed);
    const fresh = this.catchUp();
    if (this.tSec >= this.durationSec) this.status = 'finished';
    return fresh;
  }

  /** Timeline slider. Events passed over while seeking forward still fire; none fire twice in a run. */
  seek(tSec: number): SafetyEvent[] {
    if (this.status === 'stopped') return [];
    this.tSec = Math.max(0, Math.min(this.durationSec, tSec));
    if (Math.floor(this.tSec) < this.processed) this.resetMonitor();
    const fresh = this.catchUp();
    if (this.tSec >= this.durationSec) this.status = 'finished';
    else if (this.status === 'finished') this.status = 'paused';
    return fresh;
  }

  travelled(): LngLat[] { return sliceTo(this.input.route, this.cum, this.distAt(this.tSec)); }
  remaining(): LngLat[] { return sliceFrom(this.input.route, this.cum, this.distAt(this.tSec)); }

  snapshot(): SimulationSnapshot {
    const d = this.distAt(this.tSec);
    const start = this.timeline.dist[0];
    const { point, heading } = pointAt(this.input.route, this.cum, d);
    const i = Math.min(this.durationSec, Math.ceil(this.tSec));
    const active = this.status === 'running' || this.status === 'paused';
    const speedKmh = active ? this.timeline.speed[i] : 0;
    const [h, m] = (this.input.clockStart ?? '08:00').split(':').map(Number);
    const clock = (h * 3600 + m * 60 + Math.floor(this.tSec)) % 86400;
    const pad = (n: number) => String(n).padStart(2, '0');
    const span = this.totalM - start;
    return {
      status: this.status, scenarioId: this.input.scenarioId, speed: this.speed, tSec: this.tSec, durationSec: this.durationSec,
      clock: `${pad(Math.floor(clock / 3600))}:${pad(Math.floor(clock / 60) % 60)}:${pad(clock % 60)}`,
      totalM: span, travelledM: d - start, remainingM: this.totalM - d, progress: (d - start) / span,
      lat: point[1], lng: point[0], heading, speedKmh,
      movement: speedKmh < 0.5 ? 'STATIONARY' : speedKmh > this.input.thresholds.maxSpeedKmh ? 'FAST' : 'WALKING',
      pulseBpm: this.pulse(), batteryPct: Math.max(1, Math.round((this.input.batteryPct ?? 82) - this.tSec / 600)),
      steps: Math.round((d - start) / STRIDE_M),
    };
  }

  /** Illustrative demo pulse that eases between resting and walking levels with recent effort. */
  private pulse() {
    const i = Math.min(this.durationSec, Math.floor(this.tSec));
    let walking = 0;
    for (let k = Math.max(0, i - 60); k <= i; k++) if (this.timeline.speed[k] > 0.5) walking++;
    return Math.round(88 + 22 * (walking / 61) + 2 * Math.sin(i / 17));
  }

  private distAt(t: number) {
    const i = Math.min(this.durationSec, Math.floor(t));
    const a = this.timeline.dist[i];
    const b = this.timeline.dist[Math.min(this.durationSec, i + 1)];
    return a + (b - a) * (t - i);
  }

  private resetMonitor() {
    this.monitor = new SafetyMonitor({ zones: this.input.zones, thresholds: this.input.thresholds, expectedRoute: this.expected });
    this.processed = -1;
  }

  private catchUp(): SafetyEvent[] {
    const fresh: SafetyEvent[] = [];
    while (this.processed < Math.floor(this.tSec)) {
      const t = ++this.processed;
      const { point } = pointAt(this.input.route, this.cum, this.timeline.dist[t]);
      for (const e of this.monitor.process({ lng: point[0], lat: point[1], tSec: t, speedKmh: this.timeline.speed[t], accuracyM: 5 })) {
        const key = `${e.type}:${e.zoneId ?? ''}:${e.tSec}`;
        if (this.emitted.has(key)) continue;
        this.emitted.add(key);
        this.events.push(e);
        fresh.push(e);
      }
    }
    return fresh;
  }
}

export function scenarioInput(id: ScenarioId, zones: ZoneLike[], thresholds: SafetyThresholds, batteryPct?: number): SimulationInput {
  const s = SCENARIOS.find((x) => x.id === id);
  if (!s) throw new Error(`Unknown scenario ${id}`);
  return { scenarioId: id, route: s.route, expected: s.expected, startFraction: s.startFraction, clockStart: s.clockStart, profile: s.profile, zones, thresholds, batteryPct };
}
export const scenarioTitle = (id: string) => SCENARIOS.find((s) => s.id === id)?.title ?? { mk: 'Сопствена рута', en: 'Custom route' };
