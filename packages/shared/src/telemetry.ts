import type { EventParams, NotificationType, SafetySettings } from './types';

export interface DeviceState { batteryPct: number | null; gpsSignal: string; pulseSensor: string; status: string }
export interface DeviceUpdate { batteryPct?: number; charging?: boolean; gpsSignal?: string; pulseSensor?: string; pulseBpm?: number }
export interface RaisedEvent { type: NotificationType; params: EventParams }

/** Compares the stored device state with a new report. Alerts fire on transitions only, never on every report. */
export function detectDeviceEvents(prev: DeviceState, next: DeviceUpdate, s: SafetySettings, lastPulse: number | null = null): RaisedEvent[] {
  const out: RaisedEvent[] = [];
  if (prev.status === 'DISCONNECTED') out.push({ type: 'CONNECTION_RESTORED', params: {} });
  if (next.batteryPct != null && !next.charging && next.batteryPct <= s.lowBatteryPct && (prev.batteryPct == null || prev.batteryPct > s.lowBatteryPct))
    out.push({ type: 'LOW_BATTERY', params: { pct: next.batteryPct } });
  if (next.gpsSignal === 'LOST' && prev.gpsSignal !== 'LOST') out.push({ type: 'GPS_LOST', params: {} });
  if (next.gpsSignal && next.gpsSignal !== 'LOST' && prev.gpsSignal === 'LOST') out.push({ type: 'GPS_RESTORED', params: {} });
  if (next.pulseSensor === 'ERROR' && prev.pulseSensor !== 'ERROR') out.push({ type: 'SENSOR_PROBLEM', params: {} });
  if (next.pulseBpm != null && pulseOutside(next.pulseBpm, s) && (lastPulse == null || !pulseOutside(lastPulse, s)))
    out.push({ type: 'PULSE_UNUSUAL', params: { bpm: next.pulseBpm } });
  return out;
}

/** Compares against limits chosen by the parent only. With no limits set, nothing is ever "unusual". */
export function pulseOutside(bpm: number, s: Pick<SafetySettings, 'pulseMin' | 'pulseMax'>) {
  return (s.pulseMin != null && bpm < s.pulseMin) || (s.pulseMax != null && bpm > s.pulseMax);
}
