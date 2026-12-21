# Setup

> Using the shared Windows ZIP? `SETUP.bat`, `START.bat` and `START-MOBILE.bat` do all of this. See [README.txt](../README.txt).

## 1. Requirements

- Node.js 22.12 or newer
- PostgreSQL 16 or newer (only its programs are used; your own server is left alone), **or** Docker
- For a phone: the Expo Go app, if it supports Expo SDK 58, or a development build

## 2. First run

```
npm install
npm run setup
npm run dev
```

On Windows without Node.js on PATH, use `.\safes.cmd setup` and `.\safes.cmd dev`.

If PostgreSQL is installed in an unusual place, set `PG_BIN` to its `bin` folder.

### With Docker instead of PostgreSQL

`npm run setup` creates `.env` first and then stops because it cannot find PostgreSQL. Continue with:

```
docker compose up -d
npm run db:generate -w @safes360/api
npm run db:migrate
npm run db:seed
```

Then run `npm run dev:api` and `npm run dev:web` in two terminals.

## 3. Environment

All settings are in `.env` in the project root. `.env.example` describes each one. Never commit `.env`.

| Variable | Purpose |
|---|---|
| `DATABASE_URL`, `DB_PORT`, `DB_PASSWORD` | Project database |
| `JWT_SECRET` | Signs access tokens, at least 32 random characters |
| `API_PORT`, `WEB_PORT`, `MOBILE_PORT` | Ports. Setup picks free ones the first time |
| `WEB_ORIGIN` | Browser origins allowed to call the API |
| `COOKIE_SECURE` | `true` when served over HTTPS |
| `DEMO_ENABLED` | `false` removes the open demo login |
| `GOOGLE_MAPS_SERVER_KEY`, `NEXT_PUBLIC_GOOGLE_MAPS_KEY`, `EXPO_PUBLIC_GOOGLE_MAPS_KEY` | Optional, see [GOOGLE-MAPS.md](GOOGLE-MAPS.md) |
| `NOMINATIM_URL`, `OSRM_URL`, `OVERPASS_URL`, `GEO_USER_AGENT` | Open map services |
| `NEXT_PUBLIC_API_URL`, `EXPO_PUBLIC_API_URL` | Where the website and the app find the API |

Anything starting with `NEXT_PUBLIC_` or `EXPO_PUBLIC_` is visible to users. Never put a secret there.

## Mobile app

Start the API first (`npm run dev`), then:

- **In a browser:** `npm run dev:mobile:web`, open http://localhost:8081
- **On a phone:** `npm run dev:mobile` and scan the QR code. The phone and the computer must be on the same Wi-Fi, and the firewall must allow ports 4000 and 8081. The app finds the API on the same computer as Expo. If it does not, set `EXPO_PUBLIC_API_URL=http://<your computer's address>:4000` and restart Expo.
- **Android emulator or iOS simulator:** `npm run android -w @safes360/mobile` or `npm run ios -w @safes360/mobile`. iOS needs a Mac.

To publish in the stores, use EAS Build with your own Apple and Google developer accounts. The API must then be served over HTTPS.

## Tests

```
npm test
```

API tests run against `safes360_test` and refuse any database whose name does not end in `_test`.

## Before production

1. Serve everything over HTTPS and set `COOKIE_SECURE=true`.
2. Set `DEMO_ENABLED=false` and change the seeded admin password.
3. Use a managed PostgreSQL with encryption at rest and backups.
4. Connect an email service (see `forgot-password` in `apps/api/src/routes/auth.ts`).
5. Replace the public map services with Google, a paid host or your own servers, and set `GEO_USER_AGENT`.
6. Run `npm audit`. See the note in [ARCHITECTURE.md](ARCHITECTURE.md#dependencies).
7. Get legal review for children's location data.

Start commands: `npm run build`, then `npm run start -w @safes360/web` and `npm run start -w @safes360/api`.

## Troubleshooting

| Problem | Fix |
|---|---|
| "Missing .env" | Run `npm run setup` |
| Port 3000, 4000 or 8081 in use | Close the other program. Or change `WEB_PORT`, `API_PORT`, `MOBILE_PORT` or `DB_PORT` in `.env`, together with `WEB_ORIGIN`, `NEXT_PUBLIC_API_URL` and `DATABASE_URL`, then run setup again |
| Login works, then pages say "no connection" | Check http://localhost:4000/health and that `WEB_ORIGIN` contains the address in your browser |
| Search or routing fails | The public map service is busy or blocked. Try again, or add a Google key |
| Demo data looks messy | Settings, "Reset demo data", or `npm run db:seed` |
