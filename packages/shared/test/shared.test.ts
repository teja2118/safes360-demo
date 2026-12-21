import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SAFETY, DEMO_HOME, DEMO_ZONES, NOTIFICATION_TYPES, SCENARIOS, SafetyMonitor, SimulationRunner, TIME_SCALE, describeNotification,
  detectDeviceEvents, distanceM, distanceToLineM, scenarioInput, type LngLat, type ScenarioId, type ZoneLike,
} from '../src';

const run = (id: ScenarioId, th = DEFAULT_SAFETY) => {
  const r = new SimulationRunner(scenarioInput(id, DEMO_ZONES, th));
  r.start();
  while (r.status === 'running') r.advance(0.25);
  return r.events.map((e) => e.type);
};
const fresh = (id: ScenarioId = 'home-to-school') => new SimulationRunner(scenarioInput(id, DEMO_ZONES, DEFAULT_SAFETY));

describe('safe zones', () => {
  const zone: ZoneLike = { id: 'z', name: 'Z', type: 'OTHER', lat: 42, lng: 21.4, radiusM: 100 };
  const north = (m: number, tSec: number) => ({ lat: 42 + m / 111_195, lng: 21.4, tSec, speedKmh: 4 });
  it('reports entry and exit once, and nothing for the first fix', () => {
    const m = new SafetyMonitor({ zones: [zone], thresholds: DEFAULT_SAFETY });
    expect(m.process(north(0, 0))).toEqual([]);
    expect(m.process(north(150, 10)).map((e) => e.type)).toEqual(['LEFT_SAFE_ZONE']);
    expect(m.process(north(160, 20))).toEqual([]);
    expect(m.process(north(90, 30)).map((e) => e.type)).toEqual(['ENTERED_SAFE_ZONE']);
  });
  it('ignores jitter at the boundary and fixes with unusable accuracy', () => {
    const m = new SafetyMonitor({ zones: [zone], thresholds: DEFAULT_SAFETY });
    m.process(north(95, 0));
    expect([104, 98, 106, 99].flatMap((d, i) => m.process(north(d, i + 1)))).toEqual([]);
    expect(m.process({ ...north(900, 9), accuracyM: 500 })).toEqual([]);
  });
  it('respects the configured radius', () => {
    const wide = new SafetyMonitor({ zones: [{ ...zone, radiusM: 300 }], thresholds: DEFAULT_SAFETY });
    wide.process(north(0, 0));
    expect(wide.process(north(150, 5))).toEqual([]);
  });
});

describe('route simulation', () => {
  it('keeps the marker on the street geometry and never jumps', () => {
    for (const s of SCENARIOS) {
      const r = fresh(s.id);
      r.start();
      let prev: LngLat | null = null;
      let worstOff = 0;
      let worstStep = 0;
      while (r.status === 'running') {
        r.advance(1 / TIME_SCALE);
        const { lat, lng } = r.snapshot();
        worstOff = Math.max(worstOff, distanceToLineM([lng, lat], s.route));
        if (prev) worstStep = Math.max(worstStep, distanceM(prev, [lng, lat]));
        prev = [lng, lat];
      }
      expect(worstOff).toBeLessThan(0.5);
      expect(worstStep).toBeLessThan(11);
      expect(r.snapshot().progress).toBeCloseTo(1);
    }
  });
  it('pauses, resumes, restarts and scales with playback speed', () => {
    const r = fresh();
    r.start(); r.advance(1);
    expect(r.tSec).toBe(TIME_SCALE);
    r.pause(); r.advance(5);
    expect(r.tSec).toBe(TIME_SCALE);
    r.resume(); r.setSpeed(2); r.advance(1);
    expect(r.tSec).toBe(TIME_SCALE * 3);
    r.restart();
    expect(r.snapshot()).toMatchObject({ tSec: 0, travelledM: 0, status: 'running' });
    r.stop(); r.advance(1);
    expect(r.tSec).toBe(0);
  });
  it('fires skipped events when seeking forward and never repeats them', () => {
    const r = fresh();
    r.start();
    expect(r.seek(r.durationSec * 0.5).map((e) => e.type)).toEqual(['LEFT_HOME']);
    expect(r.seek(0)).toEqual([]);
    expect(r.snapshot().lng).toBeCloseTo(DEMO_HOME[0], 6);
    expect(r.seek(r.durationSec).map((e) => e.type)).toEqual(['ARRIVED_SCHOOL']);
  });
  it('travelled and remaining distance always add up', () => {
    const r = fresh();
    r.seek(400);
    const s = r.snapshot();
    expect(s.travelledM + s.remainingM).toBeCloseTo(s.totalM);
  });
  it('rejects a route with fewer than two points', () => {
    expect(() => new SimulationRunner({ scenarioId: 'custom', route: [[21, 42]], zones: [], thresholds: DEFAULT_SAFETY })).toThrow();
  });
});

describe('each scenario generates its events', () => {
  it.each<[ScenarioId, string[]]>([
    ['home-to-school', ['LEFT_HOME', 'ARRIVED_SCHOOL']],
    ['route-change', ['LEFT_HOME', 'ROUTE_DEVIATION', 'ARRIVED_SCHOOL']],
    ['school-arrival', ['ARRIVED_SCHOOL']],
    ['leave-zone', ['LEFT_SCHOOL', 'ARRIVED_HOME']],
    ['unusual-movement', ['LEFT_HOME', 'UNUSUAL_SPEED', 'PROLONGED_STOP', 'ARRIVED_SCHOOL']],
  ])('%s', (id, expected) => expect([...run(id)].sort()).toEqual([...expected].sort()));
  it('uses the thresholds set by the parent', () => {
    expect(run('unusual-movement', { ...DEFAULT_SAFETY, maxSpeedKmh: 50, prolongedStopMin: 30 })).toEqual(['LEFT_HOME', 'ARRIVED_SCHOOL']);
    expect(run('route-change', { ...DEFAULT_SAFETY, deviationM: 2000 })).not.toContain('ROUTE_DEVIATION');
  });
});

describe('device events and notifications', () => {
  const ok = { batteryPct: 50, gpsSignal: 'GOOD', pulseSensor: 'OK', status: 'CONNECTED' };
  it('alerts on transitions only', () => {
    expect(detectDeviceEvents(ok, { batteryPct: 19, gpsSignal: 'LOST' }, DEFAULT_SAFETY).map((e) => e.type)).toEqual(['LOW_BATTERY', 'GPS_LOST']);
    expect(detectDeviceEvents({ ...ok, batteryPct: 19, gpsSignal: 'LOST' }, { batteryPct: 18, gpsSignal: 'LOST' }, DEFAULT_SAFETY)).toEqual([]);
    expect(detectDeviceEvents(ok, { batteryPct: 10, charging: true }, DEFAULT_SAFETY)).toEqual([]);
  });
  it('never raises pulse alerts unless the parent set limits', () => {
    expect(detectDeviceEvents(ok, { pulseBpm: 190 }, DEFAULT_SAFETY)).toEqual([]);
    expect(detectDeviceEvents(ok, { pulseBpm: 190 }, { ...DEFAULT_SAFETY, pulseMax: 150 })[0].type).toBe('PULSE_UNUSUAL');
  });
  it('has text for every type in both languages', () => {
    for (const t of NOTIFICATION_TYPES) for (const lang of ['mk', 'en'] as const) {
      const n = describeNotification(t, { zone: 'A', pct: 1, bpm: 1, speed: 1, limit: 1, minutes: 1 }, lang);
      expect(n.title && n.body).toBeTruthy();
      expect(n.body).not.toContain('undefined');
    }
    expect(describeNotification('ROUTE_DEVIATION', {}, 'en').body).toBe('Warning: Your child has moved away from the usual route.');
    expect(describeNotification('ARRIVED_SCHOOL', {}, 'en').body).toBe('Your child has safely arrived at school.');
  });
});
