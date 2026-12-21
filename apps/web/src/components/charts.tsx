'use client';
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { useI18n } from '@/lib/i18n';

const BLUE = '#1b63ee', GRID = '#e3eaf3', INK = '#52647f';
export interface Point { label: string; value: number; /** Starts a new line segment when true, so gaps in data stay gaps. */ gap?: boolean }

function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [w, set] = useState(0);
  useEffect(() => { const o = new ResizeObserver(([e]) => set(e.contentRect.width)); o.observe(ref.current!); return () => o.disconnect(); }, []);
  return [ref, w] as const;
}
function ticks(min: number, max: number) {
  const step = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000].find((s) => (max - min) / s <= 4) ?? 20000;
  const out = []; for (let v = Math.floor(min / step) * step; v < max + step; v += step) out.push(v);
  return out;
}

/** Single-series line (readings over time) or bars (daily totals), with hover, keyboard reading and a table view. */
export function Chart({ points, kind, unit, title, height = 230 }: { points: Point[]; kind: 'line' | 'bar'; unit: string; title: string; height?: number }) {
  const { t } = useI18n();
  const [ref, w] = useWidth();
  const [hover, setHover] = useState<number | null>(null);
  const pad = { l: 46, r: 12, t: 14, b: 28 };
  const vals = points.map((p) => p.value);
  const tk = ticks(kind === 'bar' ? 0 : Math.max(0, Math.min(...vals) - 5), Math.max(...vals, 1));
  const [lo, hi] = [tk[0], tk[tk.length - 1]];
  const iw = Math.max(0, w - pad.l - pad.r), ih = height - pad.t - pad.b;
  const slot = iw / Math.max(1, points.length);
  const x = (i: number) => pad.l + (kind === 'bar' ? slot * (i + 0.5) : points.length > 1 ? (i / (points.length - 1)) * iw : iw / 2);
  const y = (v: number) => pad.t + ih - ((v - lo) / (hi - lo || 1)) * ih;
  const bw = Math.min(34, slot - 8);
  const move = (e: PointerEvent) => { const px = e.clientX - e.currentTarget.getBoundingClientRect().left - pad.l; setHover(Math.max(0, Math.min(points.length - 1, kind === 'bar' ? Math.floor(px / slot) : Math.round((px / iw) * (points.length - 1))))); };
  const key = (e: KeyboardEvent) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); setHover((h) => Math.max(0, Math.min(points.length - 1, (h ?? (d > 0 ? -1 : points.length)) + d))); } };
  const path = points.map((p, i) => `${i === 0 || p.gap ? 'M' : 'L'}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join('');
  const every = Math.max(1, Math.ceil(points.length / Math.max(2, Math.floor(iw / 96))));
  const shown: number[] = [];
  points.forEach((p, i) => { const last = shown[shown.length - 1]; if (last == null || (x(i) - x(last) > p.label.length * 6.8 * (kind === 'line' && last === 0 ? 1.5 : 1) + 14 && (kind === 'bar' || p.gap || i - last >= every))) shown.push(i); });
  const h = hover != null ? points[hover] : null;
  return (
    <figure className="m-0">
      <div ref={ref} className="relative" style={{ height }}>
        {w > 0 && <svg width={w} height={height} role="img" aria-label={title} tabIndex={0} onPointerMove={move} onPointerLeave={() => setHover(null)} onKeyDown={key} onBlur={() => setHover(null)} className="touch-pan-y rounded-lg">
          {tk.map((v) => <g key={v}><line x1={pad.l} x2={w - pad.r} y1={y(v)} y2={y(v)} stroke={GRID} /><text x={pad.l - 8} y={y(v) + 4} textAnchor="end" fontSize="12" fill={INK}>{v}</text></g>)}
          {points.map((p, i) => shown.includes(i) && <text key={i} x={x(i)} y={height - 8} textAnchor={kind === 'line' && i === 0 ? 'start' : kind === 'line' && x(i) > w - 60 ? 'end' : 'middle'} fontSize="12" fill={INK}>{p.label}</text>)}
          {kind === 'bar' ? points.map((p, i) => { const top = y(p.value), hgt = pad.t + ih - top, r = Math.min(4, hgt); const l = x(i) - bw / 2;
            return hgt > 0 && <path key={i} d={`M${l},${top + hgt}V${top + r}q0,${-r} ${r},${-r}h${bw - 2 * r}q${r},0 ${r},${r}V${top + hgt}Z`} fill={BLUE} opacity={hover == null || hover === i ? 1 : 0.45} />; })
            : <path d={path} fill="none" stroke={BLUE} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />}
          {h && kind === 'line' && <><line x1={x(hover!)} x2={x(hover!)} y1={pad.t} y2={pad.t + ih} stroke="#a9b9cd" /><circle cx={x(hover!)} cy={y(h.value)} r={5} fill={BLUE} stroke="#fff" strokeWidth={2} /></>}
        </svg>}
        {h && <div className="pointer-events-none absolute top-1 z-10 -translate-x-1/2 rounded-lg bg-navy px-3 py-1.5 text-xs whitespace-nowrap text-white shadow-lg" style={{ left: Math.max(64, Math.min(w - 64, x(hover!))) }} aria-live="polite"><strong className="text-sm">{h.value} {unit}</strong><br />{h.label}</div>}
      </div>
      <details className="mt-1 text-sm"><summary className="inline-flex min-h-9 items-center font-medium text-brand hover:underline">{t('Прикажи како табела', 'Show as table')}</summary>
        <div className="mt-2 max-h-56 overflow-auto rounded-lg border border-line"><table className="w-full text-left"><caption className="sr-only">{title}</caption><tbody>{points.map((p, i) => <tr key={i} className="border-b border-line last:border-0"><th scope="row" className="px-3 py-1.5 font-normal text-muted">{p.label}</th><td className="px-3 py-1.5 text-right font-semibold tabular-nums">{p.value} {unit}</td></tr>)}</tbody></table></div>
      </details>
    </figure>
  );
}
