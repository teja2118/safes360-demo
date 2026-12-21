import { distanceM, distanceToLineM, type LngLat } from './geo';
import type { EventParams, Fix, NotificationType, SafetyEvent, SafetyThresholds, ZoneLike } from './types';

const CONFIRM_FIXES = 3;
const MAX_USABLE_ACCURACY_M = 100;
/** A child must be this far outside the circle to count as "left", so GPS jitter at the edge cannot spam alerts. */
export const exitMargin = (radiusM: number) => Math.min(25, Math.max(8, radiusM * 0.1));

const ENTER: Record<ZoneLike['type'], NotificationType> = { HOME: 'ARRIVED_HOME', SCHOOL: 'ARRIVED_SCHOOL', GRANDPARENTS: 'ENTERED_SAFE_ZONE', OTHER: 'ENTERED_SAFE_ZONE' };
const LEAVE: Record<ZoneLike['type'], NotificationType> = { HOME: 'LEFT_HOME', SCHOOL: 'LEFT_SCHOOL', GRANDPARENTS: 'LEFT_SAFE_ZONE', OTHER: 'LEFT_SAFE_ZONE' };

export interface MonitorOptions { zones: ZoneLike[]; thresholds: SafetyThresholds; expectedRoute?: LngLat[] | null }

/**
 * Turns a stream of GPS fixes into safety events. The same class processes simulated and hardware
 * fixes, so behaviour seen in the demo is the behaviour a real device would trigger.
 */
export class SafetyMonitor {
  private inside = new Map<string, boolean>();
  private offCount = 0;
  private onCount = 0;
  private deviated = false;
  private fastCount = 0;
  private fastReported = false;
  private anchor: { at: LngLat; tSec: number; reported: boolean } | null = null;
  private opts: MonitorOptions;

  constructor(opts: MonitorOptions) { this.opts = opts; }

  update(opts: Partial<MonitorOptions>) { this.opts = { ...this.opts, ...opts }; }

  process(fix: Fix): SafetyEvent[] {
    if (fix.accuracyM != null && fix.accuracyM > MAX_USABLE_ACCURACY_M) return [];
    const here: LngLat = [fix.lng, fix.lat];
    const events: SafetyEvent[] = [];
    const emit = (type: NotificationType, params: EventParams = {}, zoneId?: string) =>
      events.push({ type, tSec: fix.tSec, lat: fix.lat, lng: fix.lng, zoneId, params });

    let insideAny = false;
    for (const z of this.opts.zones) {
      const d = distanceM(here, [z.lng, z.lat]);
      const was = this.inside.get(z.id);
      const now = was ? d <= z.radiusM + exitMargin(z.radiusM) : d <= z.radiusM;
      this.inside.set(z.id, now);
      insideAny ||= now;
      if (was === undefined || was === now) continue; // the first fix only establishes the starting state
      emit((now ? ENTER : LEAVE)[z.type], { zone: z.name }, z.id);
    }

    const { thresholds: th, expectedRoute } = this.opts;
    if (expectedRoute && expectedRoute.length > 1) {
      const off = distanceToLineM(here, expectedRoute);
      if (off > th.deviationM && !insideAny) { this.offCount++; this.onCount = 0; }
      else if (insideAny) { this.offCount = 0; this.deviated = false; } // reaching a safe zone ends a deviation silently
      else if (off <= th.deviationM * 0.6) { this.onCount++; this.offCount = 0; }
      if (!this.deviated && this.offCount >= CONFIRM_FIXES) {
        this.deviated = true;
        emit('ROUTE_DEVIATION', { meters: Math.round(off) });
      } else if (this.deviated && this.onCount >= CONFIRM_FIXES) {
        this.deviated = false;
        emit('BACK_ON_ROUTE');
      }
    }

    if (fix.speedKmh != null && fix.speedKmh > th.maxSpeedKmh) {
      if (++this.fastCount >= CONFIRM_FIXES && !this.fastReported) {
        this.fastReported = true;
        emit('UNUSUAL_SPEED', { speed: Math.round(fix.speedKmh), limit: th.maxSpeedKmh });
      }
    } else {
      this.fastCount = 0;
      this.fastReported = false;
    }

    if (insideAny || !this.anchor || distanceM(this.anchor.at, here) > 20) {
      this.anchor = { at: here, tSec: fix.tSec, reported: false };
    } else if (!this.anchor.reported && fix.tSec - this.anchor.tSec >= th.prolongedStopMin * 60) {
      this.anchor.reported = true;
      emit('PROLONGED_STOP', { minutes: th.prolongedStopMin });
    }
    return events;
  }
}
