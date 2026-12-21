import type { Child, Device, GpsLocation, Notification, PulseReading, RouteHistory, ActivityRecord, SafeZone } from '@prisma/client';
import type { ActivityDTO, ChildDTO, DeviceDTO, EventParams, LngLat, LocationDTO, NotificationDTO, PulseDTO, SafetyEvent, SafetySettings, TripDTO, ZoneLike } from '@safes360/shared';

const iso = (d: Date | null) => d?.toISOString() ?? null;
const day = (d: Date) => d.toISOString().slice(0, 10);

export const safetyOf = (c: Child): SafetySettings => ({
  deviationM: c.deviationM, maxSpeedKmh: c.maxSpeedKmh, prolongedStopMin: c.prolongedStopMin,
  lowBatteryPct: c.lowBatteryPct, pulseMin: c.pulseMin, pulseMax: c.pulseMax,
});
/** Whitelisted fields only: secret and pairing hashes never leave the API. */
export const deviceDTO = (d: Device): DeviceDTO => ({
  id: d.id, serial: d.serial, name: d.name, kind: d.kind, status: d.status, gpsSignal: d.gpsSignal, pulseSensor: d.pulseSensor,
  batteryPct: d.batteryPct, charging: d.charging, firmware: d.firmware, shoeSize: d.shoeSize, lastSeenAt: iso(d.lastSeenAt), lastFixAt: iso(d.lastFixAt), childId: d.childId,
});
export const childDTO = (c: Child & { device: Device | null }): ChildDTO => ({
  id: c.id, name: c.name, avatar: c.avatar, dateOfBirth: c.dateOfBirth ? day(c.dateOfBirth) : null, shoeSize: c.shoeSize,
  safety: safetyOf(c), device: c.device ? deviceDTO(c.device) : null,
});
export const zoneDTO = (z: SafeZone): ZoneLike & { address: string | null } => ({ id: z.id, name: z.name, type: z.type, lat: z.lat, lng: z.lng, radiusM: z.radiusM, address: z.address });
export const locationDTO = (l: GpsLocation): LocationDTO => ({
  childId: l.childId, lat: l.lat, lng: l.lng, speedKmh: l.speedKmh, heading: l.heading, accuracyM: l.accuracyM, movement: l.movement, source: l.source, recordedAt: l.recordedAt.toISOString(),
});
export const pulseDTO = (p: PulseReading): PulseDTO => ({ bpm: p.bpm, source: p.source, recordedAt: p.recordedAt.toISOString() });
export const activityDTO = (a: ActivityRecord): ActivityDTO => ({ date: day(a.date), distanceM: a.distanceM, activeMin: Math.round(a.activeSec / 60), steps: a.steps, source: a.source });
export const notificationDTO = (n: Notification, childName: string): NotificationDTO => ({
  id: n.id, type: n.type, childId: n.childId, childName, params: n.params as EventParams, lat: n.lat, lng: n.lng, source: n.source, readAt: iso(n.readAt), createdAt: n.createdAt.toISOString(),
});
export const tripDTO = (t: RouteHistory): TripDTO => ({
  id: t.id, childId: t.childId, scenario: t.scenario, source: t.source, startedAt: t.startedAt.toISOString(), endedAt: iso(t.endedAt), distanceM: t.distanceM,
  durationSec: t.durationSec, completed: t.completed, path: t.path as unknown as LngLat[], expectedPath: t.expectedPath as unknown as LngLat[] | null, events: t.events as unknown as SafetyEvent[],
});
