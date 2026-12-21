/** GeoJSON order: [longitude, latitude]. */
export type LngLat = [number, number];

const R = 6_371_008.8;
const rad = (d: number) => (d * Math.PI) / 180;

export function distanceM(a: LngLat, b: LngLat): number {
  const dLat = rad(b[1] - a[1]);
  const dLng = rad(b[0] - a[0]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function bearing(a: LngLat, b: LngLat): number {
  const y = Math.sin(rad(b[0] - a[0])) * Math.cos(rad(b[1]));
  const x = Math.cos(rad(a[1])) * Math.sin(rad(b[1])) - Math.sin(rad(a[1])) * Math.cos(rad(b[1])) * Math.cos(rad(b[0] - a[0]));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}

/** Distance from the start of the line to each vertex, in metres. */
export function cumulative(line: LngLat[]): number[] {
  const out = [0];
  for (let i = 1; i < line.length; i++) out.push(out[i - 1] + distanceM(line[i - 1], line[i]));
  return out;
}

export interface PointOnLine { point: LngLat; heading: number; index: number }

/** Position reached after walking `d` metres along the line. Always lies on the line itself. */
export function pointAt(line: LngLat[], cum: number[], d: number): PointOnLine {
  const total = cum[cum.length - 1];
  const dist = Math.max(0, Math.min(total, d));
  let lo = 0;
  let hi = cum.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (cum[mid] <= dist) lo = mid;
    else hi = mid;
  }
  const a = line[lo];
  const b = line[hi] ?? a;
  const seg = cum[hi] - cum[lo];
  const f = seg > 0 ? (dist - cum[lo]) / seg : 0;
  return { point: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], heading: bearing(a, b), index: lo };
}

/** Part of the line already travelled after `d` metres. */
export function sliceTo(line: LngLat[], cum: number[], d: number): LngLat[] {
  const p = pointAt(line, cum, d);
  return [...line.slice(0, p.index + 1), p.point];
}

export function sliceFrom(line: LngLat[], cum: number[], d: number): LngLat[] {
  const p = pointAt(line, cum, d);
  return [p.point, ...line.slice(p.index + 1)];
}

/** Shortest distance from a point to a polyline (local flat projection; accurate at city scale). */
export function distanceToLineM(p: LngLat, line: LngLat[]): number {
  if (line.length === 1) return distanceM(p, line[0]);
  const kx = rad(1) * R * Math.cos(rad(p[1]));
  const ky = rad(1) * R;
  let best = Infinity;
  for (let i = 1; i < line.length; i++) {
    const ax = (line[i - 1][0] - p[0]) * kx;
    const ay = (line[i - 1][1] - p[1]) * ky;
    const dx = (line[i][0] - p[0]) * kx - ax;
    const dy = (line[i][1] - p[1]) * ky - ay;
    const len2 = dx * dx + dy * dy;
    const t = len2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len2)) : 0;
    best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return best;
}

/** Circle polygon for drawing a safe zone on any map provider. */
export function circle(center: LngLat, radiusM: number, steps = 72): LngLat[] {
  const out: LngLat[] = [];
  const latR = radiusM / (rad(1) * R);
  const lngR = latR / Math.max(0.01, Math.cos(rad(center[1])));
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * 2 * Math.PI;
    out.push([center[0] + lngR * Math.cos(a), center[1] + latR * Math.sin(a)]);
  }
  return out;
}
