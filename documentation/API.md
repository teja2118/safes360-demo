# API reference

Base address: `http://localhost:4000/api/v1`. JSON in and out. Times are ISO 8601 in UTC. Coordinates are `lat`/`lng` fields, and paths are arrays of `[lng, lat]`.

## Authentication

Send `Authorization: Bearer <accessToken>`. Access tokens are short-lived. Get a new one from `/auth/refresh`, which also replaces the refresh token.

- **Browsers** receive the refresh token as an httpOnly cookie.
- **Mobile** sends `X-Client: mobile` and receives `refreshToken` in the body.

Errors look like `{ "error": { "code": "EMAIL_TAKEN", "message": "…" } }` with an HTTP status. Invalid input is 400 `VALIDATION` with a `fields` list. Some codes: `UNAUTHENTICATED` 401, `FORBIDDEN` 403, `NOT_FOUND` 404 (also used for another family's data), `EMAIL_TAKEN` 409, `NO_DEVICE` 409, `HARDWARE_PAIRED` 409, `RATE_LIMITED` 429, `MAP_SERVICE_DOWN` 502. Readable text for each code is in `packages/shared/src/errors.ts`.

## Auth

| Method and path | Body |
|---|---|
| POST `/auth/register` | `fullName, email, password, acceptTerms: true, acceptChildConsent: true, language` |
| POST `/auth/login` | `email, password` |
| POST `/auth/demo` | none |
| POST `/auth/refresh`, `/auth/logout` | mobile: `refreshToken` |
| POST `/auth/forgot-password` | `email` (same answer whether or not the account exists) |
| POST `/auth/reset-password` | `token, password` |

Passwords need at least 8 characters with a letter and a number.

## Account

| Method and path | Notes |
|---|---|
| GET, PATCH `/account` | `fullName, language, notifyLocation, notifyDevice, notifyPulse, retentionDays, supportAccess` |
| POST `/account/password` | `current, password`. Logs out other devices and returns a new session |
| GET `/account/export` | All data of the family |
| DELETE `/account/history` | Locations, trips, pulse, activity and notifications |
| POST `/account/delete` | `password`. Permanent |
| POST `/account/reset-demo` | Demo account only |

## Children

| Method and path | Notes |
|---|---|
| GET, POST `/children` | `name, dateOfBirth, shoeSize, avatar` |
| PATCH, DELETE `/children/:id` | Also safety limits: `deviationM, maxSpeedKmh, prolongedStopMin, lowBatteryPct, pulseMin, pulseMax` |
| GET `/children/:id/overview` | Current state, with `mode`: `DEMO`, `LIVE` or `NO_DEVICE` |
| GET `/children/:id/health?days=7` | Pulse and daily activity |
| GET `/children/:id/trips`, DELETE `…/trips/:tripId` | Route history |
| GET, POST `/children/:id/zones`; PATCH, DELETE `…/zones/:zoneId` | `name, type (HOME, SCHOOL, GRANDPARENTS, OTHER), lat, lng, radiusM (50–5000), address` |
| GET, POST `/children/:id/routes`; DELETE `…/routes/:routeId` | `name, path, isUsual` |

## Simulation (demo shoes only)

| Method and path | Body |
|---|---|
| GET `/children/:id/simulation` | Current state |
| POST `/children/:id/simulation` | `{ scenarioId }` or `{ route: [[lng, lat], …] }` |
| POST `…/simulation/control` | `{ action: "pause" \| "resume" \| "restart" \| "stop" }`, `{ action: "seek", tSec }`, `{ action: "speed", speed: 0.5 \| 1 \| 2 }` |
| POST `…/simulation/device-event` | `{ kind }`: `LOW_BATTERY, GPS_LOST, GPS_RESTORED, CONNECTION_LOST, CONNECTION_RESTORED, SENSOR_PROBLEM, PULSE_UNUSUAL, RECHARGE` |

## Devices

| Method and path | Body |
|---|---|
| POST `/children/:id/device/demo` | none |
| POST `/children/:id/device/pair` | `serial, pairingCode` |
| DELETE `/children/:id/device` | none |
| GET `/children/:id/device/history` | Connections and battery |
| POST `/device/telemetry` | Hardware only, see [HARDWARE.md](HARDWARE.md) |

## Notifications, support and maps

| Method and path | Notes |
|---|---|
| GET `/notifications?unread=true&category=location` | Categories: `location, device, pulse` |
| POST `/notifications/read` | `{ ids?, read? }`. Without `ids`, applies to all |
| DELETE `/notifications/:id` | |
| GET, POST `/tickets` | `subject, message` |
| POST `/contact` | Public contact form |
| GET `/geo/search?q=&lang=` | Public, rate limited |
| GET `/geo/reverse?lat=&lng=&lang=` | |
| POST `/geo/route` | `from: [lng, lat], to: [lng, lat]`. Walking route |
| GET `/geo/places?kind=&bbox=` | Nearby places from OpenStreetMap |
| GET `/geo/capabilities` | Map provider in use |

## Admin (administrators only)

GET `/admin/overview`, `/parents`, `/children` (masked), `/events`, `/messages`; GET, POST `/admin/devices`; PATCH, DELETE `/admin/devices/:id`; GET `/admin/tickets`, PATCH `/admin/tickets/:id`.

Registering a device returns its `secret` and `pairingCode` **once**. Only hashes are stored.

## Realtime (Socket.IO)

Connect to the API address with `auth: { token: accessToken }`. A connection receives only its own family's events.

| Event | Content |
|---|---|
| `location` | New position |
| `notification` | New notification |
| `device` | Device status |
| `pulse` | New reading |
| `simulation:state` | Started, paused, finished or changed |
| `simulation:tick` | Position while running |

## Rate limits

Login, registration and password requests: 30 per 15 minutes. Maps: 60 per minute. Device gateway: 600 per minute. Contact form: 10 per hour. Each is counted per IP address.
