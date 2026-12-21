import { DEMO_ROUTES, type LngLat } from '@safes360/shared';

/** The brand line: the actual demo walk from home to school, projected to an SVG path. */
function project(line: LngLat[], w: number, h: number) {
  const k = Math.cos((42 * Math.PI) / 180);
  const xs = line.map((p) => p[0] * k), ys = line.map((p) => -p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const s = Math.min(w / (x1 - x0), h / (y1 - y0));
  return line.map((_, i) => [(xs[i] - x0) * s + (w - (x1 - x0) * s) / 2, (ys[i] - y0) * s + (h - (y1 - y0) * s) / 2] as const);
}
const pts = project(DEMO_ROUTES.homeToSchool.coordinates, 900, 620);
const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
const [a, b] = [pts[0], pts[pts.length - 1]];

export function RouteArt({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="-70 -70 1040 760" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden>
      <path d={d} fill="none" stroke="#1b63ee" strokeOpacity=".28" strokeWidth="34" strokeLinecap="round" strokeLinejoin="round" />
      <path d={d} fill="none" stroke="#8fc8ff" strokeOpacity=".75" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="0.1 20" />
      <circle cx={a[0]} cy={a[1]} r="44" fill="#1b63ee" fillOpacity=".25" stroke="#1b63ee" strokeOpacity=".6" strokeWidth="2" />
      <circle cx={a[0]} cy={a[1]} r="10" fill="#fff" />
      <circle cx={b[0]} cy={b[1]} r="56" fill="#8fc8ff" fillOpacity=".16" stroke="#8fc8ff" strokeOpacity=".6" strokeWidth="2" />
      <circle cx={b[0]} cy={b[1]} r="10" fill="#8fc8ff" />
    </svg>
  );
}
