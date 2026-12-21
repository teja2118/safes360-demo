# Hardware integration

## What the shoe needs

A GPS receiver calculates a position. It does **not** send it anywhere. For tracking away from home, one of these must carry the data to the internet:

| Option | How | Trade-off |
|---|---|---|
| Cellular/IoT in the shoe (LTE-M, NB-IoT) | The shoe calls the gateway directly | Works alone. Needs a SIM and plan, uses more battery |
| Phone as gateway | The shoe sends over Bluetooth to a phone, the phone calls the gateway | Cheaper and lighter. Works only near that phone |

Neither exists yet. The gateway below accepts data from both. The Bluetooth bridge in the mobile app would be new work, since it depends on the chosen chip.

Typical parts: GNSS receiver with antenna, microcontroller, modem or Bluetooth, optical pulse sensor, accelerometer, battery with magnetic charging. Battery life, accuracy, water resistance and child safety must be measured on the real product. The platform makes no claims about them.

## Register and pair

1. Admin panel, Devices, **Register device**. Copy the secret and pairing code. They are shown once.
2. Put the serial number and secret in the device firmware. Print the pairing code for the parent.
3. The parent opens Device Management and enters the serial number and pairing code.

The child then switches to **LIVE**. Simulations are refused for that child, so real and simulated data never mix.

## Send data

```
POST /api/v1/device/telemetry
Authorization: Device <serial>:<secret>
Content-Type: application/json
```
```json
{
  "recordedAt": "2026-12-13T07:35:10Z",
  "gps": { "lat": 41.9992, "lng": 21.4209, "accuracyM": 6, "speedKmh": 4.8, "heading": 112 },
  "gpsSignal": "GOOD",
  "pulse": { "bpm": 104 },
  "pulseSensor": "OK",
  "battery": { "pct": 82, "charging": false },
  "steps": 14,
  "firmware": "1.0.3"
}
```

Only `recordedAt` is required. Unknown fields are refused. `steps` is the number since the previous message. `gpsSignal` is `GOOD`, `WEAK` or `LOST`. `pulseSensor` is `OK` or `ERROR`.

| Answer | Meaning |
|---|---|
| 202 | Accepted. `events` lists any notifications it caused |
| 400 `BAD_TIMESTAMP` | More than 2 minutes in the future or 24 hours old |
| 401 `DEVICE_UNAUTHENTICATED` | Wrong serial number or secret |
| 409 `NOT_PAIRED` | No child is linked yet |
| 429 | Slow down |

Suggested interval: 10–30 seconds while moving, 2–4 minutes at rest. A device silent for 5 minutes is marked disconnected and the parent is told, so at rest it must report more often than that. No pulse for 15 minutes is also reported.

Positions with poor accuracy do not trigger zone or route alerts.

## Test without hardware

Register and pair a device with a test child, then:

```powershell
$env:DEVICE_SERIAL='S360-HW-0001'; $env:DEVICE_SECRET='<secret>'; npm run device:emulate -w '@safes360/api'
```

The emulator walks from home to school through the real gateway and the dashboard shows **LIVE**. The position comes from a script, so say so when presenting it.

## Before real use

- Use HTTPS with certificate checks in the firmware, and keep the secret in protected storage.
- Add a way to replace a leaked secret. Today that means unpairing, deleting and registering the device again.
- Add signed firmware updates.
- Complete radio, battery, material and child-product safety certification.
