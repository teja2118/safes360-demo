# Architecture and privacy

```
 Website / dashboard / admin (Next.js)      Mobile app (Expo)
              │  HTTPS + Socket.IO                │
              └──────────────┬────────────────────┘
                        API (Express)
        ┌───────────────┬────┴─────────┬──────────────────┐
  Simulation service  Tracking     Device gateway     Map proxy
  (demo shoes only)   zones,       (hardware only)    Google or
        └────────────► alerts ◄────────┘              OpenStreetMap
                          │
                     PostgreSQL (Prisma)
```

## Shared rules

`packages/shared` holds the geofence, route deviation, unusual speed, prolonged stop, battery and pulse rules, the simulation engine and the texts. Both the simulator and real devices pass through the same rules, so a demo notification is created exactly like a real one.

## Demo and live data

Every stored location, pulse, trip and notification has a source: `SIMULATED` or `DEVICE`. Simulated shoes have no secret, so they cannot use the hardware gateway, and a child with real hardware cannot be simulated. The public `/demo` page runs entirely in the browser.

## Maps

`apps/api/src/services/geo.ts` is the only place that calls search and routing services, with Google and OpenStreetMap behind the same functions. The server key never reaches a browser. The services receive the searched text or coordinates, never a name or account.

## Protecting children's data

- Every request checks that the child belongs to the logged-in parent. Another family's data answers "not found".
- Realtime events go only to the family's own connections.
- Administrators cannot see location, pulse, birth date or photo. The child's name appears only with the parent's permission. Viewing parents or children is logged.
- Passwords are hashed with bcrypt. Refresh tokens, reset tokens, device secrets and pairing codes are stored only as hashes.
- Refresh tokens are replaced on each use. The mobile app keeps its token in the system's secure storage.
- Login, reset, map and device requests are rate limited. All input is validated.
- Parents can export data, delete history or the account, and choose how long history is kept (7 days to 1 year, 30 days by default). Older history is deleted automatically.
- Registration needs separate consent for a child's data.

Still needed before launch: encryption at rest from the database host, two-step login, an independent security test and legal review.

## Design decisions

- **The mobile map runs in a web view**, so Android and iOS look the same and work without a Google key. MapLibre is loaded from unpkg with a checksum, so the map needs internet.
- **Simulations run in the API**, so the website and the phone show the same walk. They are kept in memory, which means one API process.

## Dependencies

`npm audit` (13 December 2026) lists 10 findings, 4 of them high. They come from Prisma's command-line tools, Expo's build tools and the SVG selector parser in `react-native-svg`. The automatic fixes would install incompatible major versions (for example Expo 52), so they were not applied. Update Prisma to version 7 and Expo as a planned change, and run the audit again before production.
