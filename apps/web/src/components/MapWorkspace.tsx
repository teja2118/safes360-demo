'use client';
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Crosshair, Flag, Layers, LoaderCircle, LocateFixed, MapPin, Navigation, Route as RouteIcon, Save, Search, X } from 'lucide-react';
import { LABELS, formatDistance, formatSpeed, timeAgo, type DeviceDTO, type LngLat, type LocationDTO, type PlaceDTO, type PoiDTO, type RouteDTO } from '@safes360/shared';
import { api } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import type { SimController, Zone } from '@/lib/live';
import { MapView, ZONE_COLORS, type MapHandle, type MapMarker } from './map/MapView';
import { SimulationPanel, useSimulationLayers } from './SimulationPanel';
import { Badge, Field, Note, useAction } from './ui';

export function PlaceSearch({ placeholder, onPick, value, icon }: { placeholder: string; onPick: (p: PlaceDTO) => void; value?: string; icon?: ReactNode }) {
  const { t, lang } = useI18n();
  const [q, setQ] = useState(value ?? '');
  const [res, setRes] = useState<PlaceDTO[] | null>(null);
  const a = useAction();
  useEffect(() => { setQ(value ?? ''); }, [value]);
  const go = (e: FormEvent) => { e.preventDefault(); if (q.trim().length > 1) void a.run(async () => setRes(await api<PlaceDTO[]>(`/geo/search?lang=${lang}&q=${encodeURIComponent(q.trim())}`))); };
  return (
    <div className="relative" onKeyDown={(e) => e.key === 'Escape' && setRes(null)}>
      <form onSubmit={go} role="search" className="relative">
        <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted">{icon ?? <Search size={18} />}</span>
        <input className="input pr-12 pl-11" value={q} onChange={(e) => { setQ(e.target.value); setRes(null); }} placeholder={placeholder} aria-label={placeholder} />
        <button className="absolute top-1 right-1 grid size-9 place-items-center rounded-lg bg-brand text-white hover:bg-brand-deep disabled:opacity-50" disabled={a.busy || q.trim().length < 2} aria-label={t('Пребарај', 'Search')}>{a.busy ? <LoaderCircle size={17} className="animate-spin" /> : <Search size={17} />}</button>
      </form>
      {a.error && <Note tone="error" className="mt-2">{a.error}</Note>}
      {res && (
        <ul className="absolute z-30 mt-1.5 max-h-72 w-full overflow-auto rounded-xl border border-line bg-white p-1.5 shadow-lift">
          {!res.length && <li className="px-3 py-3 text-sm text-muted">{t('Нема резултати. Проверете го правописот или додадете град.', 'No results. Check the spelling or add a city.')}</li>}
          {res.map((p, i) => <li key={i}><button className="block w-full rounded-lg px-3 py-2 text-left hover:bg-mist" onClick={() => { onPick(p); setQ(p.label); setRes(null); }}><span className="block text-sm font-semibold">{p.label}</span><span className="line-clamp-1 text-xs text-muted">{p.sublabel}</span></button></li>)}
        </ul>)}
    </div>
  );
}

export function ModeBadge({ mode }: { mode: 'DEMO' | 'LIVE' | 'NO_DEVICE' }) {
  const { t } = useI18n();
  if (mode === 'LIVE') return <Badge tone="ok"><span className="size-2 rounded-full bg-ok" />{t('УРЕД ВО ЖИВО', 'LIVE DEVICE')}</Badge>;
  return <Badge tone="warn"><span className="size-2 rounded-full border-2 border-warn" />{mode === 'DEMO' ? t('ДЕМО РЕЖИМ', 'DEMO MODE') : t('НЕМА УРЕД', 'NO DEVICE')}</Badge>;
}

const POI_KINDS: [PoiDTO['kind'], string, string][] = [['school', 'Училишта', 'Schools'], ['hospital', 'Болници', 'Hospitals'], ['emergency', 'Полиција и пожарна', 'Police and fire'], ['public', 'Јавни места', 'Public places']];

interface Props {
  sim: SimController; childName: string; zones?: Zone[]; location?: LocationDTO | null; device?: DeviceDTO | null; mode: 'DEMO' | 'LIVE' | 'NO_DEVICE';
  onSaveRoute?: (name: string, path: LngLat[], usual: boolean) => Promise<unknown>; className?: string;
}

/** Worldwide map with search, route planner, layers and the simulation. Shared by the public demo and the dashboard. */
export function MapWorkspace({ sim, childName, zones = [], location, device, mode, onSaveRoute, className = 'h-[calc(100dvh-10rem)] min-h-[560px]' }: Props) {
  const { t, lang } = useI18n();
  const map = useRef<MapHandle>(null);
  const [ready, setReady] = useState<MapHandle | null>(null);
  const [tab, setTab] = useState<'sim' | 'route' | 'layers'>('sim');
  const [card, setCard] = useState(false);
  const [follow, setFollow] = useState(true);
  const [found, setFound] = useState<PlaceDTO | null>(null);
  const [from, setFrom] = useState<PlaceDTO | null>(null);
  const [to, setTo] = useState<PlaceDTO | null>(null);
  const [picking, setPicking] = useState<'from' | 'to' | null>(null);
  const [route, setRoute] = useState<RouteDTO | null>(null);
  const [kinds, setKinds] = useState<PoiDTO['kind'][]>([]);
  const [pois, setPois] = useState<PoiDTO[]>([]);
  const [poi, setPoi] = useState<PoiDTO | null>(null);
  const [traffic, setTraffic] = useState(false);
  const [routeName, setRouteName] = useState('');
  const [saved, setSaved] = useState(false);
  const planner = useAction(); const places = useAction(); const saving = useAction();

  const select = useMemo(() => () => setCard((c) => !c), []);
  const layers = useSimulationLayers(sim.state, childName, select);
  const s = sim.state?.snapshot;
  const pos: LngLat | null = s && mode !== 'LIVE' ? [s.lng, s.lat] : location ? [location.lng, location.lat] : null;

  useEffect(() => { if (ready && follow && pos && (s?.status === 'running' || mode === 'LIVE')) ready.panTo(pos); }, [ready, follow, mode, s?.status, Math.round((pos?.[0] ?? 0) * 2500), Math.round((pos?.[1] ?? 0) * 2500)]); // eslint-disable-line react-hooks/exhaustive-deps

  const planRoute = (a: PlaceDTO | null, b: PlaceDTO | null) => {
    setRoute(null); setSaved(false);
    if (!a || !b) return;
    void planner.run(async () => {
      const r = await api<RouteDTO>('/geo/route', 'POST', { from: [a.lng, a.lat], to: [b.lng, b.lat] });
      setRoute(r); map.current?.fit(r.coordinates);
    });
  };
  const setEnd = (which: 'from' | 'to', p: PlaceDTO | null) => { if (which === 'from') { setFrom(p); planRoute(p, to); } else { setTo(p); planRoute(from, p); } };
  const onMapClick = async (p: LngLat) => {
    setPoi(null);
    if (!picking) return;
    const which = picking;
    setPicking(null);
    const plain: PlaceDTO = { label: `${p[1].toFixed(5)}, ${p[0].toFixed(5)}`, sublabel: '', lat: p[1], lng: p[0], bbox: null };
    const named = await api<PlaceDTO | null>(`/geo/reverse?lat=${p[1]}&lng=${p[0]}&lang=${lang}`).catch(() => null);
    setEnd(which, { ...plain, label: named?.label || plain.label });
  };
  const loadPois = (want: PoiDTO['kind'][]) => {
    if (!want.length || !map.current) return setPois([]);
    const b = map.current.bounds();
    void places.run(async () => setPois((await Promise.all(want.map((k) => api<PoiDTO[]>(`/geo/places?kind=${k}&bbox=${b.join(',')}`)))).flat()));
  };

  const custom = route && tab !== 'layers' ? route : null;
  const showSim = !!sim.state && !(tab === 'route' && route);
  const { markers, lines, circles } = useMemo(() => {
    const m: MapMarker[] = [];
    const c = zones.map((z) => ({ id: `zone-${z.id}`, center: [z.lng, z.lat] as LngLat, radiusM: z.radiusM, color: ZONE_COLORS[z.type] }));
    for (const z of zones) m.push({ id: `z-${z.id}`, at: [z.lng, z.lat], kind: 'zone', zoneType: z.type, label: `${z.name} (${z.radiusM} m)` });
    const l = [];
    if (showSim) {
      l.push(...layers.lines);
      c.push(...layers.circles.filter((x) => !c.some((y) => y.id === x.id)));
      m.push(...layers.markers.filter((x) => !m.some((y) => y.id === x.id)));
    } else {
      if (route) l.push({ id: 'plan', coords: route.coordinates, color: '#1b63ee', width: 7 });
      if (location) m.push({ id: 'child', at: [location.lng, location.lat], kind: 'child', simulated: location.source === 'SIMULATED', heading: null, label: childName, onClick: select });
    }
    if (from && !showSim) m.push({ id: 'from', at: [from.lng, from.lat], kind: 'start', label: from.label });
    if (to && !showSim) m.push({ id: 'to', at: [to.lng, to.lat], kind: 'end', label: to.label });
    if (found) m.push({ id: 'found', at: [found.lng, found.lat], kind: 'place', label: found.label });
    for (const p of pois) m.push({ id: p.id, at: [p.lng, p.lat], kind: p.kind, label: p.name || p.kind, onClick: () => setPoi(p) });
    return { markers: m, lines: l, circles: c };
  }, [zones, layers, showSim, route, location, from, to, found, pois, childName, select]);

  const tabs = [['sim', t('Симулација', 'Simulation'), Navigation], ['route', t('Рута', 'Route'), RouteIcon], ['layers', t('Слоеви', 'Layers'), Layers]] as const;
  const end = (which: 'from' | 'to', value: PlaceDTO | null, label: string) => (
    <div>
      <p className="mb-1.5 text-sm font-semibold">{label}</p>
      <PlaceSearch placeholder={t('Адреса, улица или град', 'Address, street or city')} value={value?.label} onPick={(p) => { setEnd(which, p); map.current?.flyTo([p.lng, p.lat], 15); }} icon={which === 'from' ? <MapPin size={18} /> : <Flag size={18} />} />
      <button type="button" aria-pressed={picking === which} onClick={() => setPicking(picking === which ? null : which)} className={`mt-1.5 inline-flex min-h-9 items-center gap-1.5 text-sm font-semibold ${picking === which ? 'text-bad' : 'text-brand hover:underline'}`}><Crosshair size={16} />{picking === which ? t('Кликнете на мапата (откажи)', 'Click on the map (cancel)') : t('Избери на мапа', 'Pick on the map')}</button>
    </div>
  );

  return (
    <div className={`grid overflow-hidden rounded-2xl border border-line bg-white text-ink shadow-card lg:grid-cols-[minmax(0,1fr)_360px] max-lg:h-auto! ${className}`}>
      <div className="relative min-h-0 max-lg:h-[62dvh] max-lg:min-h-[400px]">
        <MapView ref={map} className="absolute inset-0" markers={markers} lines={lines} circles={circles} picking={!!picking} onClick={onMapClick} onUserMove={() => setFollow(false)}
          onReady={(h) => { setReady(h); if (sim.state) h.fit(sim.state.route); else if (zones.length > 1) h.fit(zones.map((z) => [z.lng, z.lat])); else if (pos) h.flyTo(pos, 15); }} />
        <div className="absolute top-3 right-3 left-3 z-10 flex flex-wrap items-start gap-2 sm:right-auto sm:w-[380px]">
          <div className="w-full drop-shadow-lg"><PlaceSearch placeholder={t('Пребарајте држава, град, улица или адреса', 'Search a country, city, street or address')} onPick={(p) => { setFound(p); setFollow(false); if (p.bbox) map.current?.fit([[p.bbox[0], p.bbox[1]], [p.bbox[2], p.bbox[3]]], 40); else map.current?.flyTo([p.lng, p.lat]); }} /></div>
          <ModeBadge mode={mode} />
          {found && <button className="inline-flex min-h-7 items-center gap-1 rounded-full bg-white px-3 text-xs font-semibold shadow" onClick={() => setFound(null)}><X size={14} />{t('Тргни резултат', 'Clear result')}</button>}
        </div>
        {pos && <button aria-pressed={follow} title={t('Следи го детето', 'Follow the child')} aria-label={t('Следи го детето', 'Follow the child')} onClick={() => { setFollow(true); map.current?.flyTo(pos, Math.max(16, map.current.zoom())); }} className={`absolute right-2.5 bottom-44 max-sm:bottom-[12.5rem] z-10 grid size-10 place-items-center rounded-lg shadow-md ${follow ? 'bg-brand text-white' : 'bg-white text-ink'}`}><LocateFixed size={19} /></button>}
        {poi && <div className="absolute bottom-10 left-3 z-10 w-64 rounded-xl bg-white p-4 shadow-lift"><p className="font-bold">{poi.name || t('Без име', 'Unnamed')}</p><p className="text-sm text-muted">{POI_KINDS.find((k) => k[0] === poi.kind)![lang === 'mk' ? 1 : 2]}</p><p className="mt-1 text-xs text-muted">{t('Извор', 'Source')}: OpenStreetMap</p></div>}
        {card && pos && (
          <div className="absolute bottom-10 left-3 z-10 w-[min(300px,calc(100%-5rem))] animate-rise rounded-2xl bg-white p-4 shadow-lift" role="dialog" aria-label={childName}>
            <div className="flex items-start justify-between gap-2"><div><p className="font-bold">{childName}</p><p className="text-xs font-semibold text-warn">{mode === 'LIVE' ? LABELS.source.DEVICE[lang] : t('Симулирана локација', 'Simulated location')}</p></div><button onClick={() => setCard(false)} aria-label={t('Затвори', 'Close')} className="grid size-8 place-items-center rounded-lg hover:bg-mist"><X size={17} /></button></div>
            <Address lat={pos[1]} lng={pos[0]} moving={s?.status === 'running'} />
            <dl className="mt-2 grid grid-cols-2 gap-2 text-sm">
              {[[t('GPS сигнал', 'GPS signal'), LABELS.signal[device?.gpsSignal ?? 'GOOD'][lang]], [t('Батерија', 'Battery'), `${s?.batteryPct ?? device?.batteryPct ?? '–'}%`], [t('Движење', 'Movement'), LABELS.movement[s?.movement ?? location?.movement ?? 'UNKNOWN'][lang]], [t('Брзина', 'Speed'), formatSpeed(s?.speedKmh ?? location?.speedKmh ?? 0, lang)],
                [t('Ажурирано', 'Updated'), s?.status === 'running' ? t('сега', 'now') : location ? timeAgo(location.recordedAt, lang) : t('сега', 'now')]].map(([k, v]) => <div key={k}><dt className="text-xs text-muted">{k}</dt><dd className="font-semibold">{v}</dd></div>)}
            </dl>
          </div>)}
      </div>

      <aside className="flex min-h-0 flex-col border-line max-lg:border-t lg:border-l">
        <div role="tablist" className="grid grid-cols-3 border-b border-line">
          {tabs.map(([id, label, Icon]) => <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`inline-flex min-h-12 items-center justify-center gap-1.5 border-b-2 text-sm font-semibold ${tab === id ? 'border-brand text-brand' : 'border-transparent text-muted hover:text-ink'}`}><Icon size={16} />{label}</button>)}
        </div>
        <div className="min-h-0 flex-1 overflow-auto p-5">
          {tab === 'sim' && (mode === 'LIVE'
            ? <Note>{t('Ова дете носи вистински уред. Мапата ја прикажува неговата последна потврдена локација, а симулациите се оневозможени.', 'This child wears real hardware. The map shows its last verified location, and simulations are disabled.')}</Note>
            : <SimulationPanel sim={sim} customRoute={route?.coordinates} onStarted={() => { setFollow(true); if (pos) map.current?.flyTo(pos, 16); }} />)}
          {tab === 'route' && (
            <div className="grid gap-5">
              {end('from', from, t('Почетна точка', 'Starting point'))}{end('to', to, t('Дестинација', 'Destination'))}
              {planner.busy && <p className="flex items-center gap-2 text-sm text-muted" role="status"><LoaderCircle size={17} className="animate-spin" />{t('Се пресметува пешачка рута…', 'Finding a walking route…')}</p>}
              {planner.error && <Note tone="error">{planner.error}</Note>}
              {custom && <div className="grid gap-3 rounded-xl bg-mist p-4">
                <p className="text-sm">{t('Пешачка рута', 'Walking route')}: <strong>{formatDistance(custom.distanceM, lang)}</strong></p>
                {mode !== 'LIVE' && <button className="btn btn-primary" onClick={() => { setTab('sim'); void planner.run(async () => { await sim.start({ route: custom.coordinates }); setFollow(true); map.current?.flyTo(custom.coordinates[0], 16); }); }}><Navigation size={17} />{t('Симулирај движење', 'Simulate movement')}</button>}
                {onSaveRoute && (saved ? <Note tone="ok">{t('Рутата е зачувана како вообичаена.', 'The route is saved as the usual route.')}</Note> : <>
                  <Field label={t('Име на рутата', 'Route name')} value={routeName} maxLength={80} onChange={(e) => setRouteName(e.target.value)} placeholder={t('Дом – Училиште', 'Home – School')} />
                  <button className="btn btn-ghost" disabled={!routeName.trim() || saving.busy} onClick={() => saving.run(() => onSaveRoute(routeName.trim(), custom.coordinates, true)).then((ok) => ok && setSaved(true))}><Save size={17} />{t('Зачувај како вообичаена', 'Save as usual route')}</button>
                  {saving.error && <Note tone="error">{saving.error}</Note>}</>)}
              </div>}
            </div>)}
          {tab === 'layers' && (
            <div className="grid gap-5">
              <fieldset><legend className="mb-2 text-sm font-semibold">{t('Места во близина', 'Nearby places')}</legend>
                <div className="grid gap-1">{POI_KINDS.map(([k, mk, en]) => <label key={k} className="flex min-h-10 cursor-pointer items-center gap-3"><input type="checkbox" className="size-5 accent-brand" checked={kinds.includes(k)} onChange={(e) => { const n = e.target.checked ? [...kinds, k] : kinds.filter((x) => x !== k); setKinds(n); loadPois(n); }} />{t(mk, en)}</label>)}</div>
                {!!kinds.length && <button className="btn btn-ghost btn-sm mt-2" disabled={places.busy} onClick={() => loadPois(kinds)}>{places.busy ? t('Се вчитува…', 'Loading…') : t('Пребарај го овој дел', 'Search this area')}</button>}
                {places.error && <Note tone="error" className="mt-3">{places.error}</Note>}
                {!places.busy && !places.error && !!kinds.length && <p className="mt-2 text-sm text-muted">{t(`Прикажани: ${pois.length}. Извор: OpenStreetMap.`, `Showing ${pois.length}. Source: OpenStreetMap.`)}</p>}
              </fieldset>
              <div><p className="mb-1 text-sm font-semibold">{t('Сообраќај и Street View', 'Traffic and Street View')}</p>
                {ready?.hasTraffic ? <label className="flex min-h-10 cursor-pointer items-center gap-3"><input type="checkbox" className="size-5 accent-brand" checked={traffic} onChange={(e) => { setTraffic(e.target.checked); ready.setTraffic(e.target.checked); }} />{t('Прикажи сообраќај', 'Show traffic')}</label>
                  : <Note>{t('Не е поврзано. Овие податоци доаѓаат од Google Maps и се појавуваат кога ќе се внесе клуч за API.', 'Not connected. This data comes from Google Maps and appears once an API key is set.')}</Note>}
              </div>
              <p className="text-sm leading-relaxed text-muted">{t('Платформата не прикажува податоци за криминал, инциденти или „опасни улици“, бидејќи не е поврзан потврден извор.', 'The platform shows no crime, incident or “dangerous street” data, because no verified source is connected.')}</p>
            </div>)}
        </div>
      </aside>
    </div>
  );
}

/** Street name for a position. While moving it refreshes sparingly, since public geocoders are rate limited. */
export function Address({ lat, lng, moving, className = 'mt-1 text-sm' }: { lat: number; lng: number; moving?: boolean; className?: string }) {
  const { lang, t } = useI18n();
  const [text, setText] = useState<string | null>(null);
  const at = useRef([lat, lng]);
  at.current = [lat, lng];
  const key = moving ? 'moving' : `${lat.toFixed(4)},${lng.toFixed(4)}`;
  useEffect(() => {
    let live = true;
    const load = () => api<PlaceDTO | null>(`/geo/reverse?lat=${at.current[0]}&lng=${at.current[1]}&lang=${lang}`).then((p) => live && setText(p ? [p.label, p.sublabel].filter(Boolean).join(', ') : null)).catch(() => live && setText(null));
    void load();
    const id = moving ? setInterval(load, 8000) : undefined;
    return () => { live = false; clearInterval(id); };
  }, [key, lang, moving]);
  return <p className={className}>{text ?? t(`Координати ${lat.toFixed(4)}, ${lng.toFixed(4)}`, `Coordinates ${lat.toFixed(4)}, ${lng.toFixed(4)}`)}</p>;
}
