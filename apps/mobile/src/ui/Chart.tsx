import { useState } from 'react';
import { View, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { C, T } from './index';

export interface Point { label: string; value: number; /** Starts a new segment, so gaps in data stay gaps. */ gap?: boolean }
function ticks(min: number, max: number) {
  const step = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000].find((s) => (max - min) / s <= 4) ?? 20000;
  const out = []; for (let v = Math.floor(min / step) * step; v < max + step; v += step) out.push(v);
  return out;
}
/** One series as a line or bars. Touch or drag to read a value. */
export function Chart({ points, kind, unit, title }: { points: Point[]; kind: 'line' | 'bar'; unit: string; title: string }) {
  const [w, setW] = useState(0);
  const [pick, setPick] = useState<number | null>(null);
  const height = 200, left = 42, right = 8, top = 10, bottom = 26;
  const values = points.map((p) => p.value);
  const tk = ticks(kind === 'bar' ? 0 : Math.max(0, Math.min(...values) - 5), Math.max(...values, 1));
  const lo = tk[0], hi = tk[tk.length - 1], iw = Math.max(1, w - left - right), ih = height - top - bottom, slot = iw / points.length;
  const x = (i: number) => left + (kind === 'bar' ? slot * (i + 0.5) : (i / Math.max(1, points.length - 1)) * iw);
  const y = (v: number) => top + ih - ((v - lo) / (hi - lo || 1)) * ih;
  const bw = Math.min(30, slot - 6);
  const read = (e: GestureResponderEvent) => { const px = e.nativeEvent.locationX - left; setPick(Math.max(0, Math.min(points.length - 1, kind === 'bar' ? Math.floor(px / slot) : Math.round((px / iw) * (points.length - 1))))); };
  const labels = points.length < 2 ? [0] : kind === 'bar' ? points.map((_, i) => i).filter((i) => i % Math.ceil(points.length / Math.max(2, Math.floor(iw / 62))) === 0) : [0, points.length - 1];
  const p = pick != null ? points[pick] : null;
  const summary = `${title}. ${Math.min(...values)}–${Math.max(...values)} ${unit}`;
  return (
    <View>
      <View style={{ minHeight: 24 }} accessibilityLiveRegion="polite">{p ? <T size={14}><T size={14} weight={700}>{p.value} {unit}</T> · {p.label}</T> : <T size={14} color={C.muted}>{Math.min(...values)}–{Math.max(...values)} {unit}</T>}</View>
      <View accessible accessibilityRole="image" accessibilityLabel={summary} style={{ height }} onLayout={(e) => setW(e.nativeEvent.layout.width)} onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderGrant={read} onResponderMove={read}>
        {w > 0 && <View pointerEvents="none"><Svg width={w} height={height}>
          {tk.map((v) => <G key={v}><Line x1={left} x2={w - right} y1={y(v)} y2={y(v)} stroke="#e3eaf3" /><SvgText x={left - 7} y={y(v) + 4} textAnchor="end" fontSize={11} fontFamily="Onest_400Regular" fill={C.muted}>{v}</SvgText></G>)}
          {labels.map((i) => <SvgText key={i} x={x(i)} y={height - 6} textAnchor={kind === 'bar' ? 'middle' : i === 0 ? 'start' : 'end'} fontSize={11} fontFamily="Onest_400Regular" fill={C.muted}>{points[i].label}</SvgText>)}
          {kind === 'bar' ? points.map((q, i) => { const h = top + ih - y(q.value), r = Math.min(4, h), l = x(i) - bw / 2; return h > 0 && <Path key={i} d={`M${l},${y(q.value) + h}v${r - h}q0,${-r} ${r},${-r}h${bw - 2 * r}q${r},0 ${r},${r}v${h - r}Z`} fill={C.brand} opacity={pick == null || pick === i ? 1 : 0.45} />; })
            : <Path d={points.map((q, i) => `${i === 0 || q.gap ? 'M' : 'L'}${x(i).toFixed(1)},${y(q.value).toFixed(1)}`).join('')} fill="none" stroke={C.brand} strokeWidth={2} strokeLinejoin="round" />}
          {p && kind === 'line' && <><Line x1={x(pick!)} x2={x(pick!)} y1={top} y2={top + ih} stroke="#a9b9cd" /><Circle cx={x(pick!)} cy={y(p.value)} r={5} fill={C.brand} stroke="#fff" strokeWidth={2} /></>}
        </Svg></View>}
      </View>
    </View>);
}
