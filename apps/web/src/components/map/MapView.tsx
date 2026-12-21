'use client';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useEffect, useImperativeHandle, useRef, useState, type CSSProperties, type Ref } from 'react';
import { createPortal } from 'react-dom';
import { Building2, Footprints, GraduationCap, Heart, House, Landmark, MapPin, School, ShieldPlus, Siren, TriangleAlert } from 'lucide-react';
import { DEMO_HOME, type LngLat, type PoiDTO, type ZoneLike } from '@safes360/shared';
import { useI18n } from '@/lib/i18n';
import { createMap, type LineStyle, type MapAdapter } from './adapter';

export interface MapMarker {
  id: string; at: LngLat; kind: 'child' | 'zone' | 'start' | 'end' | 'place' | 'event' | PoiDTO['kind']; label: string;
  simulated?: boolean; heading?: number | null; zoneType?: ZoneLike['type']; onClick?: () => void;
}
export interface MapLine extends LineStyle { id: string; coords: LngLat[] }
export interface MapCircle { id: string; center: LngLat; radiusM: number; color: string }
export interface MapHandle { fit: MapAdapter['fit']; flyTo: MapAdapter['flyTo']; panTo: MapAdapter['panTo']; bounds: MapAdapter['bounds']; zoom: MapAdapter['zoom']; setTraffic: MapAdapter['setTraffic']; hasTraffic: boolean; provider: string }

interface Props {
  ref?: Ref<MapHandle | null>; center?: LngLat; zoom?: number; markers?: MapMarker[]; lines?: MapLine[]; circles?: MapCircle[]; picking?: boolean;
  onClick?: (p: LngLat) => void; onMoveEnd?: () => void; onUserMove?: () => void; onReady?: (m: MapHandle) => void; className?: string;
}
export const ZONE_COLORS: Record<ZoneLike['type'], string> = { HOME: '#1b63ee', SCHOOL: '#0f7a52', GRANDPARENTS: '#7a4bc9', OTHER: '#b05c00' };
const ZONE_ICONS = { HOME: House, SCHOOL: GraduationCap, GRANDPARENTS: Heart, OTHER: MapPin };
const POI = { school: ['#0f7a52', School], hospital: ['#b9283a', ShieldPlus], emergency: ['#7a4bc9', Siren], public: ['#52647f', Landmark] } as const;
const PIN = { start: ['#0d2850', House], end: ['#1b63ee', MapPin], place: ['#1b63ee', Building2], event: ['#b9283a', TriangleAlert] } as const;

/** Declarative map. Give it markers, lines and circles; it works the same with every provider. */
export function MapView({ ref, center = DEMO_HOME, zoom = 15, markers = [], lines = [], circles = [], picking, onClick, onMoveEnd, onUserMove, onReady, className = '' }: Props) {
  const { lang, t } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapAdapter | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const cb = useRef({ onClick, onMoveEnd, onUserMove, onReady });
  cb.current = { onClick, onMoveEnd, onUserMove, onReady };
  const start = useRef({ center, zoom });
  const nodes = useRef(new Map<string, HTMLButtonElement>());
  const positions = useRef(new Map<string, { at: LngLat; raf: number }>());
  const shapes = useRef(new Map<string, unknown>());
  const [, redraw] = useState(0);

  useImperativeHandle(ref, () => (map ? handle(map) : null) as MapHandle, [map]);

  useEffect(() => {
    let live = true;
    let made: MapAdapter | null = null;
    const host = document.createElement('div');
    host.style.cssText = 'position:absolute;inset:0';
    box.current!.append(host);
    setFailed(false);
    createMap(host, { ...start.current, lang, onClick: (p) => cb.current.onClick?.(p), onMoveEnd: () => cb.current.onMoveEnd?.(), onUserMove: () => cb.current.onUserMove?.() })
      .then((m) => { if (!live) return m.destroy(); made = m; setMap(m); cb.current.onReady?.(handle(m)); })
      .catch((e) => { console.error('Map failed to load', e); if (live) setFailed(true); });
    const held = { nodes: nodes.current, positions: positions.current, shapes: shapes.current };
    return () => {
      live = false;
      held.positions.forEach((p) => cancelAnimationFrame(p.raf));
      held.nodes.clear(); held.positions.clear(); held.shapes.clear();
      setMap(null); made?.destroy(); host.remove();
    };
  }, [lang, attempt]);

  useEffect(() => {
    if (!map) return;
    const ids = new Set(markers.map((m) => m.id));
    let added = false;
    for (const m of markers) {
      let el = nodes.current.get(m.id);
      const pos = positions.current.get(m.id);
      if (!el || !pos) {
        el = document.createElement('button'); el.type = 'button';
        nodes.current.set(m.id, el); positions.current.set(m.id, { at: m.at, raf: 0 });
        map.setMarker(m.id, m.at, el); added = true;
      } else if (pos.at[0] !== m.at[0] || pos.at[1] !== m.at[1]) {
        cancelAnimationFrame(pos.raf);
        const from = pos.at, t0 = performance.now(), node = el;
        // Short steps glide between updates; big jumps (a new trip, a seek) move at once.
        const glide = m.kind === 'child' && Math.hypot(from[0] - m.at[0], from[1] - m.at[1]) < 0.0012 && !document.hidden;
        const step = (now: number) => {
          const k = glide ? Math.min(1, (now - t0) / 260) : 1;
          pos.at = k === 1 ? m.at : [from[0] + (m.at[0] - from[0]) * k, from[1] + (m.at[1] - from[1]) * k];
          map.setMarker(m.id, pos.at, node);
          if (k < 1) pos.raf = requestAnimationFrame(step);
        };
        step(t0);
      }
      el.setAttribute('aria-label', m.label); el.title = m.label;
      el.onclick = (e) => { e.stopPropagation(); m.onClick?.(); };
    }
    for (const id of [...nodes.current.keys()]) if (!ids.has(id)) {
      cancelAnimationFrame(positions.current.get(id)!.raf);
      map.removeMarker(id); nodes.current.delete(id); positions.current.delete(id); added = true;
    }
    if (added) redraw((n) => n + 1);
  }, [map, markers]);

  useEffect(() => {
    if (!map) return;
    const want = new Set([...lines.map((l) => l.id), ...circles.map((c) => c.id)]);
    for (const id of [...shapes.current.keys()]) if (!want.has(id)) { map.removeShape(id); shapes.current.delete(id); }
    for (const c of circles) {
      const key = `${c.center}|${c.radiusM}|${c.color}`;
      if (shapes.current.get(c.id) !== key) { map.setCircle(c.id, c.center, c.radiusM, c.color); shapes.current.set(c.id, key); }
    }
    for (const l of lines) if (l.coords.length > 1 && shapes.current.get(l.id) !== l.coords) { map.setLine(l.id, l.coords, l); shapes.current.set(l.id, l.coords); }
  }, [map, lines, circles]);

  return (
    <div className={`${className.includes('absolute') ? '' : 'relative'} isolate overflow-hidden bg-[#e6eef7] ${className}`}>
      <div ref={box} className={`absolute inset-0 ${picking ? '[&_canvas]:cursor-crosshair!' : ''}`} role="application" aria-label={t('Интерактивна мапа', 'Interactive map')} />
      {map && markers.map((m) => { const el = nodes.current.get(m.id); return el ? createPortal(<Marker m={m} el={el} />, el, m.id) : null; })}
      {!map && !failed && <p className="absolute inset-0 grid place-items-center text-sm font-medium text-muted" role="status">{t('Се вчитува мапата…', 'Loading the map…')}</p>}
      {failed && (
        <div className="absolute inset-0 grid place-content-center justify-items-center gap-3 p-6 text-center" role="alert">
          <p className="max-w-[38ch] font-medium">{t('Мапата не може да се вчита. Проверете ја интернет-врската и дали прелистувачот поддржува WebGL.', 'The map could not load. Check your internet connection and that your browser supports WebGL.')}</p>
          <button className="btn btn-primary btn-sm" onClick={() => setAttempt((a) => a + 1)}>{t('Обиди се повторно', 'Try again')}</button>
        </div>
      )}
    </div>
  );
}
const handle = (m: MapAdapter): MapHandle => ({ fit: m.fit, flyTo: m.flyTo, panTo: m.panTo, bounds: m.bounds, zoom: m.zoom, setTraffic: m.setTraffic, hasTraffic: m.hasTraffic, provider: m.provider });

function Marker({ m, el }: { m: MapMarker; el: HTMLElement }) {
  const child = m.kind === 'child';
  const poi = m.kind in POI ? POI[m.kind as keyof typeof POI] : null;
  const pin = m.kind in PIN ? PIN[m.kind as keyof typeof PIN] : null;
  const color = m.kind === 'zone' ? ZONE_COLORS[m.zoneType ?? 'OTHER'] : poi?.[0] ?? pin?.[0] ?? '';
  useEffect(() => {
    // classList keeps the positioning classes that MapLibre adds to the same element.
    el.classList.add('mk', child ? 'mk-child' : poi ? 'mk-poi' : 'mk-pin');
    el.classList.toggle('sim', !!m.simulated);
    el.style.setProperty('--c', color);
    el.style.zIndex = child ? '5' : m.kind === 'event' ? '4' : '1';
  }, [el, child, poi, color, m.simulated, m.kind]);
  if (child) return <>{m.heading != null && <span className="cone" style={{ transform: `rotate(${m.heading}deg)` } as CSSProperties} />}<span className="dot"><Footprints size={22} /></span></>;
  const Icon = m.kind === 'zone' ? ZONE_ICONS[m.zoneType ?? 'OTHER'] : poi?.[1] ?? pin![1];
  return <Icon size={poi ? 13 : 17} />;
}
