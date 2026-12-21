# SafeS 360°

Smart children's shoes by SAFE STEP TECHNOLOGIES. **Every Step Matters.**

A working prototype of the platform: public website, parent dashboard, mobile app (Android and iOS), API, database, GPS simulation, device gateway and admin panel. Macedonian is the default language and English is one click away.

> **Prototype status.** There is no physical SafeS 360° shoe connected yet. Movement, pulse and battery in the demo are simulated and labelled as simulated everywhere. The platform is ready to receive real device data (see [hardware integration](documentation/HARDWARE.md)). It is not a medical device.

## Run it

**Received this project as `SafeS360.zip` on Windows?** Follow [README.txt](README.txt): run `SETUP.bat` once, then `START.bat`. Nothing else has to be installed. The `runtime` folder in the ZIP contains Node.js and PostgreSQL.

The rest of this page is for developers.

You need **Node.js 22.12+** and **PostgreSQL 16+** installed. The project starts its own private database on port 5433 and does not touch an existing PostgreSQL server.

On Windows, `safes.cmd` finds Node.js in the `runtime` folder, on PATH, or in a WebStorm installation:

```powershell
.\safes.cmd setup
```
```powershell
.\safes.cmd dev
```

On any system with Node.js on PATH:

```
npm install
npm run setup
npm run dev
```

| Part | Address |
|---|---|
| Website, dashboard and admin | http://localhost:3000 |
| API | http://localhost:4000 (`/health` to check) |
| Mobile app in a browser | `npm run dev:mobile:web`, then http://localhost:8081 |
| Mobile app on a phone | `npm run dev:mobile`, see [setup](documentation/SETUP.md#mobile-app) |

`setup` creates `.env` with random secrets and free ports (the addresses above are the defaults), starts the database, applies migrations and loads demo data. It is safe to run again, but stop the platform first.

**Accounts.** "Try the demo" opens the demo family with no password. The admin email is `ADMIN_EMAIL` and its password is `ADMIN_PASSWORD`, both in your local `.env`.

## What is in the project

```
apps/web         Next.js website, parent dashboard, admin panel
apps/mobile      Expo / React Native app
apps/api         Express API, Socket.IO, Prisma schema, migrations, seed
packages/shared  Geofencing, simulation engine, alert rules, texts and types used by all three
documentation    Guides
scripts          Setup, database and development launchers
```

## Documentation

- [Setup](documentation/SETUP.md): installation, environment, mobile, production notes, troubleshooting
- [Demo guide](documentation/DEMO.md): a 5-minute presentation script
- [API reference](documentation/API.md)
- [Hardware integration](documentation/HARDWARE.md): connecting a real shoe
- [Google Maps setup](documentation/GOOGLE-MAPS.md): optional
- [Architecture and privacy](documentation/ARCHITECTURE.md)

## Commands

| Command | Does |
|---|---|
| `npm run dev` | Database, API and website together |
| `npm run dev:api`, `dev:web`, `dev:mobile`, `dev:mobile:web` | One part |
| `npm test` | Shared rules and API tests (uses a separate `safes360_test` database) |
| `npm run typecheck` | All TypeScript projects |
| `npm run build` | Production build of the website |
| `npm run db:start`, `db:stop`, `db:status` | The project database |
| `npm run db:migrate`, `db:seed` | Schema and demo data |

## Known limits

- **No push notifications.** The mobile app shows alerts while it is open and keeps them in the Alerts tab. Alerts with the app closed need Expo Push or FCM/APNs and a developer account.
- **No email service.** Password reset works, but in development the link is printed in the API console. Connect an email provider before real use.
- **Public map services.** Without a Google key the platform uses OpenFreeMap, Nominatim, OSRM and Overpass. They suit a prototype, not production traffic.
- **No live traffic or incident data.** No verified source is connected, so none is shown.
- **Google Maps is implemented but untested**, because no key was available.
- **Simulations live in the API's memory.** Restarting the API ends a running simulation. Run one API process.
- **No legal review.** The privacy and terms texts are drafts and need a lawyer before launch, as does processing children's data under GDPR and Macedonian law.
