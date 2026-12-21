import { cumulative, pointAt, sliceFrom, sliceTo, type LngLat } from './geo';
import type { SimulationStateDTO } from './types';

export interface WalkLine { id: string; coords: LngLat[]; color: string; width: number; dash?: boolean; opacity?: number }

/** The expected, remaining and travelled lines of the current walk, drawn the same way on web and mobile. */
export function walkLines({ route, expected, snapshot: s }: SimulationStateDTO, cum = cumulative(route)): WalkLine[] {
  const lines: WalkLine[] = [];
  const end = cum[cum.length - 1], at = end - s.remainingM, from = end - s.totalM;
  if (expected !== route && JSON.stringify(expected) !== JSON.stringify(route)) lines.push({ id: 'sim-expected', coords: expected, color: '#52647f', width: 5, dash: true, opacity: 0.9 });
  if (s.remainingM > 1) lines.push({ id: 'sim-remaining', coords: sliceFrom(route, cum, at), color: '#7fb2ff', width: 7 });
  if (at - from > 1) {
    const head = pointAt(route, cum, from);
    lines.push({ id: 'sim-travelled', coords: [head.point, ...sliceTo(route, cum, at).slice(head.index + 1)], color: '#124bc0', width: 7 });
  }
  return lines;
}
/** Events worth a pin on the map. */
export const PINNED_EVENTS = ['ROUTE_DEVIATION', 'UNUSUAL_SPEED', 'PROLONGED_STOP'];
