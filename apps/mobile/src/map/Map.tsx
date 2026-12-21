import { useEffect, useImperativeHandle, useMemo, useRef, useState, type Ref } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { DEMO_HOME, PINNED_EVENTS, circle, walkLines, type LngLat, type SimulationStateDTO, type WalkLine, type ZoneLike, type ZoneType } from '@safes360/shared';
import { GOOGLE_KEY } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { Btn, Loading, T } from '@/ui';
import { Frame, type FrameHandle } from './Frame';
import { mapHtml } from './html';

export const ZONE_COLORS: Record<ZoneType, string> = { HOME: '#1b63ee', SCHOOL: '#0f7a52', GRANDPARENTS: '#7a4bc9', OTHER: '#b05c00' };
const PIN_COLORS = { start: '#0d2850', end: '#1b63ee', place: '#1b63ee', event: '#b9283a' };
export interface MapMarker { id: string; at: LngLat; kind: 'child' | 'zone' | keyof typeof PIN_COLORS; label: string; simulated?: boolean; heading?: number | null; zoneType?: ZoneType }
export interface MapHandle { fit: (p: LngLat[]) => void; fly: (c: LngLat, zoom?: number) => void; pan: (c: LngLat) => void }
interface Props {
  ref?: Ref<MapHandle>; center?: LngLat; zoom?: number; markers?: MapMarker[]; lines?: WalkLine[]; zones?: ZoneLike[]; style?: StyleProp<ViewStyle>;
  onPress?: (p: LngLat) => void; onMarker?: (id: string) => void; onDrag?: () => void; onReady?: () => void;
}
const NONE: never[] = [];

export function Map({ ref, center = DEMO_HOME, zoom = 15, markers = NONE, lines = NONE, zones = NONE, style, onPress, onMarker, onDrag, onReady }: Props) {
  const { lang, t } = useI18n();
  const frame = useRef<FrameHandle>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const start = useRef({ center, zoom });
  const html = useMemo(() => mapHtml({ ...start.current, lang, googleKey: GOOGLE_KEY }), [lang]);
  useEffect(() => { setReady(false); setFailed(false); }, [html, attempt]);

  const send = (m: object) => frame.current?.send(m);
  useImperativeHandle(ref, () => ({ fit: (points) => { if (points.length) send({ type: 'fit', points }); }, fly: (c, z) => send({ type: 'fly', center: c, zoom: z }), pan: (c) => send({ type: 'pan', center: c }) }), []);

  const circles = useMemo(() => zones.map((z) => ({ id: `zone-${z.id}`, ring: circle([z.lng, z.lat], z.radiusM), color: ZONE_COLORS[z.type] })), [zones]);
  useEffect(() => {
    if (!ready) return;
    const pins = zones.map((z) => ({ id: `z-${z.id}`, at: [z.lng, z.lat], kind: 'zone', zoneType: z.type, label: z.name, color: ZONE_COLORS[z.type] }));
    send({ type: 'draw', circles, lines, markers: [...pins, ...markers.map((m) => ({ ...m, color: m.kind in PIN_COLORS ? PIN_COLORS[m.kind as keyof typeof PIN_COLORS] : undefined }))] });
  }, [ready, markers, lines, circles, zones]);

  const onMessage = (json: string) => {
    const m = JSON.parse(json) as { type: string; at: LngLat; id: string };
    if (m.type === 'ready') { setReady(true); setFailed(false); onReady?.(); } else if (m.type === 'failed') setFailed(true);
    else if (m.type === 'click') onPress?.(m.at); else if (m.type === 'marker') onMarker?.(m.id); else if (m.type === 'drag') onDrag?.();
  };
  return (
    <View style={[{ backgroundColor: '#e6eef7', overflow: 'hidden' }, style]}>
      <Frame key={`${lang}${attempt}`} ref={frame} html={html} onMessage={onMessage} title={t('Интерактивна мапа', 'Interactive map')} />
      {!ready && !failed && <View pointerEvents="none" style={StyleSheet.absoluteFill}><Loading label={t('Се вчитува мапата…', 'Loading the map…')} /></View>}
      {failed && <View style={[StyleSheet.absoluteFill, { backgroundColor: '#e6eef7', alignItems: 'center', justifyContent: 'center', gap: 14, padding: 28 }]}><T center>{t('Мапата не може да се вчита. Проверете ја интернет-врската.', 'The map could not load. Check your internet connection.')}</T><Btn small label={t('Обиди се повторно', 'Try again')} onPress={() => setAttempt((a) => a + 1)} /></View>}
    </View>
  );
}

/** What the current walk adds to a map. Zones come from the walk itself, so both always match. */
export function useWalk(sim: SimulationStateDTO | null, label: string) {
  return useMemo(() => {
    const markers: MapMarker[] = [];
    if (!sim) return { markers, lines: [] as WalkLine[] };
    const s = sim.snapshot;
    if (s.scenarioId === 'custom') markers.push({ id: 'sim-end', at: sim.route[sim.route.length - 1], kind: 'end', label: '' });
    sim.events.forEach((e, i) => { if (PINNED_EVENTS.includes(e.type)) markers.push({ id: `ev-${i}`, at: [e.lng, e.lat], kind: 'event', label: e.type }); });
    markers.push({ id: 'child', at: [s.lng, s.lat], kind: 'child', simulated: true, heading: s.speedKmh > 0.5 ? s.heading : null, label });
    return { markers, lines: walkLines(sim) };
  }, [sim, label]);
}
