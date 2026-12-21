import type { LngLat } from './geo';
import type { SimulationSnapshot } from './simulation';

export type Lang = 'mk' | 'en';
/** SIMULATED = produced by the demo engine. DEVICE = received from authenticated hardware. */
export type DataSource = 'SIMULATED' | 'DEVICE';
export type ZoneType = 'HOME' | 'SCHOOL' | 'GRANDPARENTS' | 'OTHER';
export type DeviceKind = 'SIMULATED' | 'HARDWARE';
export type DeviceStatus = 'CONNECTED' | 'DISCONNECTED' | 'NEVER_CONNECTED';
export type SignalStatus = 'GOOD' | 'WEAK' | 'LOST' | 'UNKNOWN';
export type SensorStatus = 'OK' | 'ERROR' | 'UNKNOWN';
export type MovementStatus = 'WALKING' | 'STATIONARY' | 'FAST' | 'UNKNOWN';

export const NOTIFICATION_TYPES = [
  'ARRIVED_SCHOOL', 'LEFT_SCHOOL', 'ARRIVED_HOME', 'LEFT_HOME', 'ENTERED_SAFE_ZONE', 'LEFT_SAFE_ZONE',
  'ROUTE_DEVIATION', 'BACK_ON_ROUTE', 'UNUSUAL_SPEED', 'PROLONGED_STOP',
  'LOW_BATTERY', 'GPS_LOST', 'GPS_RESTORED', 'CONNECTION_LOST', 'CONNECTION_RESTORED', 'SENSOR_PROBLEM',
  'PULSE_UNUSUAL', 'PULSE_STOPPED',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];
export type NotificationCategory = 'location' | 'device' | 'pulse';
export type Severity = 'info' | 'success' | 'warning' | 'critical';

export interface ZoneLike { id: string; name: string; type: ZoneType; lat: number; lng: number; radiusM: number }

export interface SafetyThresholds {
  /** Distance from the expected route before a deviation counts. */
  deviationM: number;
  maxSpeedKmh: number;
  prolongedStopMin: number;
}

export interface SafetySettings extends SafetyThresholds {
  lowBatteryPct: number;
  /** Chosen by the parent. null = pulse alerts are off. The platform suggests no medical limits. */
  pulseMin: number | null;
  pulseMax: number | null;
}

export const DEFAULT_SAFETY: SafetySettings = {
  deviationM: 70, maxSpeedKmh: 15, prolongedStopMin: 5, lowBatteryPct: 20, pulseMin: null, pulseMax: null,
};

export interface Fix { lat: number; lng: number; tSec: number; speedKmh: number | null; accuracyM?: number | null }
export type EventParams = Record<string, string | number>;

export interface SafetyEvent {
  type: NotificationType;
  tSec: number;
  lat: number;
  lng: number;
  zoneId?: string;
  params: EventParams;
}

export interface NotificationDTO {
  id: string; type: NotificationType; childId: string; childName: string; params: EventParams;
  lat: number | null; lng: number | null; source: DataSource; readAt: string | null; createdAt: string;
}
export interface ChildDTO {
  id: string; name: string; avatar: string | null; dateOfBirth: string | null; shoeSize: number | null;
  safety: SafetySettings; device: DeviceDTO | null;
}
export interface DeviceDTO {
  id: string; serial: string; name: string; kind: DeviceKind; status: DeviceStatus; gpsSignal: SignalStatus;
  pulseSensor: SensorStatus; batteryPct: number | null; charging: boolean; firmware: string | null; shoeSize: number | null;
  lastSeenAt: string | null; lastFixAt: string | null; childId: string | null;
}
export interface LocationDTO {
  childId: string; lat: number; lng: number; speedKmh: number | null; heading: number | null; accuracyM: number | null;
  movement: MovementStatus; source: DataSource; recordedAt: string;
}
export interface PulseDTO { bpm: number; source: DataSource; recordedAt: string }
export interface ActivityDTO { date: string; distanceM: number; activeMin: number; steps: number | null; source: DataSource }
export interface TripDTO {
  id: string; childId: string; scenario: string; source: DataSource; startedAt: string; endedAt: string | null;
  distanceM: number; durationSec: number; completed: boolean; path: LngLat[]; expectedPath: LngLat[] | null; events: SafetyEvent[];
}
export interface OverviewDTO {
  child: ChildDTO; location: LocationDTO | null; pulse: PulseDTO | null; today: ActivityDTO | null;
  notifications: NotificationDTO[]; trips: TripDTO[]; mode: 'DEMO' | 'LIVE' | 'NO_DEVICE';
}
export interface PlaceDTO { label: string; sublabel: string; lat: number; lng: number; bbox: [number, number, number, number] | null }
export interface PoiDTO { id: string; name: string; kind: 'school' | 'hospital' | 'emergency' | 'public'; lat: number; lng: number }
export interface RouteDTO { coordinates: LngLat[]; distanceM: number; provider: 'google' | 'osrm' | 'stored' }
export interface UserSettingsDTO {
  language: Lang; notifyLocation: boolean; notifyDevice: boolean; notifyPulse: boolean; retentionDays: number; supportAccess: boolean;
}
export interface UserDTO {
  id: string; email: string; fullName: string; role: 'PARENT' | 'ADMIN'; isDemo: boolean; settings: UserSettingsDTO;
}
export interface SimulationStateDTO {
  childId: string; tripId: string; snapshot: SimulationSnapshot; route: LngLat[]; expected: LngLat[]; zones: ZoneLike[]; events: SafetyEvent[];
}
export interface SavedRouteDTO { id: string; name: string; path: LngLat[]; distanceM: number; isUsual: boolean }
