'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, Square } from 'lucide-react';
import { LABELS, PLAYBACK_SPEEDS, SCENARIOS, SimulationRunner, TIME_SCALE, cumulative, describeNotification, distanceM, formatDistance, formatSpeed, walkLines, PINNED_EVENTS, DEFAULT_SAFETY, DEMO_ZONES, scenarioInput, type LngLat, type ScenarioId, type SimulationStateDTO, type ZoneLike } from '@safes360/shared';
import { useI18n } from '@/lib/i18n';
import type { SimController } from '@/lib/live';
import { Badge, Note, useAction } from './ui';
import { ZONE_COLORS, type MapCircle, type MapLine, type MapMarker } from './map/MapView';

/** Runs the same engine as the server, entirely in the visitor's browser. Nothing is stored or sent. */
export function useLocalSimulation(): SimController {
  const runner = useRef<SimulationRunner | null>(null);
  const [state, setState] = useState<SimulationStateDTO | null>(null);
  const publish = () => { const r = runner.current; if (r) setState({ childId: 'public-demo', tripId: '', snapshot: r.snapshot(), route: r.input.route, expected: r.expected, zones: r.input.zones, events: [...r.events] }); };
  useEffect(() => {
    let last = performance.now();
    const id = setInterval(() => {
      const now = performance.now();
      if (runner.current?.status === 'running') { runner.current.advance(Math.min(1, (now - last) / 1000)); publish(); }
      last = now;
    }, 200);
    return () => clearInterval(id);
  }, []);
  return useMemo(() => ({
    state,
    start: async (what) => {
      runner.current = new SimulationRunner('scenarioId' in what ? scenarioInput(what.scenarioId, DEMO_ZONES, DEFAULT_SAFETY) : { scenarioId: 'custom', route: what.route, zones: endpointZones(what.route), thresholds: DEFAULT_SAFETY });
      runner.current.start(); publish();
    },
    control: async (c) => {
      const r = runner.current; if (!r) return;
      if (c.action === 'speed') r.setSpeed(c.speed); else if (c.action === 'seek') r.seek(c.tSec); else r[c.action]();
      publish();
    },
  }), [state]);
}
/** For a visitor's own route, the two ends act as home and school so the zone alerts can be seen. */
function endpointZones(route: LngLat[]): ZoneLike[] {
  const total = distanceM(route[0], route[route.length - 1]);
  const radiusM = Math.round(Math.min(150, Math.max(30, total / 5)));
  return [['HOME', route[0]], ['SCHOOL', route[route.length - 1]]].map(([type, p], i) => ({ id: `end-${i}`, name: String(type), type: type as ZoneLike['type'], lng: (p as LngLat)[0], lat: (p as LngLat)[1], radiusM }));
}

/** Lines, circles and markers for the current walk. */
export function useSimulationLayers(state: SimulationStateDTO | null, label: string, onSelect?: () => void) {
  const route = state?.route;
  const cum = useMemo(() => (route ? cumulative(route) : null), [route]);
  const s = state?.snapshot;
  return useMemo(() => {
    const lines: MapLine[] = [], markers: MapMarker[] = [], circles: MapCircle[] = [];
    if (!state || !route || !cum || !s) return { lines, markers, circles };
    lines.push(...walkLines(state, cum));
    for (const z of state.zones) circles.push({ id: `zone-${z.id}`, center: [z.lng, z.lat], radiusM: z.radiusM, color: ZONE_COLORS[z.type] });
    for (const z of state.zones) markers.push({ id: `z-${z.id}`, at: [z.lng, z.lat], kind: 'zone', zoneType: z.type, label: z.name });
    if (state.snapshot.scenarioId === 'custom') markers.push({ id: 'sim-end', at: route[route.length - 1], kind: 'end', label: '' });
    for (const [i, e] of state.events.entries()) if (PINNED_EVENTS.includes(e.type)) markers.push({ id: `ev-${i}`, at: [e.lng, e.lat], kind: 'event', label: e.type });
    markers.push({ id: 'child', at: [s.lng, s.lat], kind: 'child', simulated: true, heading: s.speedKmh > 0.5 ? s.heading : null, label, onClick: onSelect });
    return { lines, markers, circles };
  }, [state, route, cum, s, label, onSelect]);
}

const STATUS = { ready: ['Подготвено', 'Ready'], running: ['Во тек', 'Running'], paused: ['Паузирано', 'Paused'], finished: ['Завршено', 'Finished'], stopped: ['Запрено', 'Stopped'] } as const;

export function SimulationPanel({ sim, customRoute: planned, onStarted }: { sim: SimController; customRoute?: LngLat[] | null; onStarted?: () => void }) {
  const { t, lang } = useI18n();
  const a = useAction();
  const [pick, setPick] = useState<ScenarioId | 'custom'>('home-to-school');
  const [drag, setDrag] = useState<number | null>(null);
  const s = sim.state?.snapshot;
  const live = s?.status === 'running' || s?.status === 'paused';
  const tripId = sim.state?.tripId, running = sim.state?.snapshot.scenarioId;
  const customRoute = useMemo(() => planned ?? (running === 'custom' ? sim.state!.route : null), [planned, tripId, running]); // eslint-disable-line react-hooks/exhaustive-deps
  // After a reload the running trip decides what the selector shows.
  useEffect(() => { if (running && !planned) setPick(running); }, [tripId, running]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (customRoute) setPick('custom'); else setPick((p) => (p === 'custom' ? 'home-to-school' : p)); }, [customRoute]);

  const start = () => a.run(async () => { await sim.start(pick === 'custom' ? { route: customRoute! } : { scenarioId: pick }); onStarted?.(); });
  const cmd = (c: Parameters<SimController['control']>[0]) => void a.run(() => sim.control(c));
  const seekTo = () => { if (drag != null) { cmd({ action: 'seek', tSec: drag }); setDrag(null); } };
  const tSec = drag ?? s?.tSec ?? 0;
  const pct = s ? (tSec / s.durationSec) * 100 : 0;
  const stat = (k: string, v: string) => <div><dt className="text-xs text-muted">{k}</dt><dd className="text-[15px] font-bold tabular-nums">{v}</dd></div>;

  return (
    <section aria-label={t('GPS симулација', 'GPS simulation')} className="grid gap-4">
      <div>
        <label htmlFor="scenario" className="mb-1.5 block text-sm font-semibold">{t('Сценарио', 'Scenario')}</label>
        <select id="scenario" className="input" value={pick} onChange={(e) => setPick(e.target.value as ScenarioId)}>
          {SCENARIOS.map((x) => <option key={x.id} value={x.id}>{x.title[lang]}</option>)}
          {customRoute && <option value="custom">{t('Ваша рута', 'Your route')}</option>}
        </select>
        <p className="mt-1.5 text-sm leading-relaxed text-muted">{pick === 'custom' ? t('Детето ја следи рутата што ја избравте.', 'The child follows the route you chose.') : SCENARIOS.find((x) => x.id === pick)!.description[lang]}</p>
      </div>

      <div className="flex flex-wrap gap-2">
        {!live && <button className="btn btn-primary flex-1" disabled={a.busy} onClick={start}><Play size={18} />{t('Започни симулација', 'Start simulation')}</button>}
        {s?.status === 'running' && <button className="btn btn-primary flex-1" disabled={a.busy} onClick={() => cmd({ action: 'pause' })}><Pause size={18} />{t('Пауза', 'Pause')}</button>}
        {s?.status === 'paused' && <button className="btn btn-primary flex-1" disabled={a.busy} onClick={() => cmd({ action: 'resume' })}><Play size={18} />{t('Продолжи', 'Resume')}</button>}
        {live && <button className="btn btn-ghost px-3.5" disabled={a.busy} onClick={() => cmd({ action: 'stop' })}><Square size={16} />{t('Стоп', 'Stop')}</button>}
        {s && <button className="btn btn-ghost px-3.5" disabled={a.busy} onClick={() => cmd({ action: 'restart' })}><RotateCcw size={16} />{t('Одново', 'Restart')}</button>}
      </div>
      {a.error && <Note tone="error">{a.error}</Note>}

      {s && <>
        <div className="flex items-center justify-between gap-3">
          <Badge tone={s.status === 'running' ? 'brand' : s.status === 'finished' ? 'ok' : 'neutral'}>{STATUS[s.status][lang === 'mk' ? 0 : 1]}</Badge>
          <div role="group" aria-label={t('Брзина на репродукција', 'Playback speed')} className="inline-flex rounded-lg bg-mist p-0.5">
            {PLAYBACK_SPEEDS.map((x) => <button key={x} aria-pressed={s.speed === x} disabled={!live} onClick={() => cmd({ action: 'speed', speed: x })} className={`min-h-8 rounded-md px-3 text-sm font-semibold disabled:opacity-50 ${s.speed === x ? 'bg-white text-brand shadow-sm' : 'text-muted hover:text-ink'}`}>{x}x</button>)}
          </div>
        </div>
        <div>
          <input type="range" className="slider" style={{ ['--p' as string]: `${pct}%` }} min={0} max={s.durationSec} step={1} value={Math.round(tSec)} disabled={s.status === 'stopped'}
            aria-label={t('Временска линија', 'Timeline')} aria-valuetext={`${Math.round(pct)}%`} onChange={(e) => setDrag(Number(e.target.value))} onPointerUp={seekTo} onKeyUp={seekTo} onBlur={seekTo} />
          <div className="mt-1.5 flex justify-between text-sm"><span className="font-bold tabular-nums">{s.clock}</span><span className="text-muted tabular-nums">{Math.round(s.progress * 100)}% {t('од рутата', 'of route')}</span></div>
        </div>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-xl bg-mist p-4">
          {stat(t('Поминато', 'Travelled'), formatDistance(s.travelledM, lang))}{stat(t('Преостанато', 'Remaining'), formatDistance(s.remainingM, lang))}
          {stat(t('Брзина', 'Speed'), formatSpeed(s.speedKmh, lang))}{stat(t('Движење', 'Movement'), LABELS.movement[s.movement][lang])}
        </dl>
        {!!sim.state!.events.length && (
          <ol className="grid gap-2" aria-live="polite" aria-label={t('Настани', 'Events')}>
            {sim.state!.events.map((e, i) => { const n = describeNotification(e.type, e.params, lang); return (
              <li key={i} className={`animate-rise rounded-xl border-l-4 px-3.5 py-2.5 text-sm ${{ critical: 'border-bad bg-[#fdf0f1]', warning: 'border-warn bg-[#fff6e6]', success: 'border-ok bg-[#ecf8f2]', info: 'border-brand bg-[#edf4ff]' }[n.severity]}`}><p className="font-bold">{n.title}</p><p className="leading-snug">{n.body}</p></li>); })}
          </ol>)}
      </>}
      <p className="text-xs leading-relaxed text-muted">{t(`Времето е забрзано: на 1x, една секунда прикажува ${TIME_SCALE} симулирани секунди.`, `Time is compressed: at 1x, one second shows ${TIME_SCALE} simulated seconds.`)}</p>
    </section>
  );
}
