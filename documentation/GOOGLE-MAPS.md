# Google Maps setup (optional)

Everything works without Google, using OpenStreetMap data. Add keys to switch to Google Maps.

**Status:** this path is written but has not been run with a real key. Check search, routing and the maps after adding yours.

1. Open https://console.cloud.google.com, create a project and turn on billing. Google requires it. Check current prices and set a budget alert.
2. In **APIs & Services, Library**, enable **Maps JavaScript API**, **Geocoding API** and **Routes API**.
3. In **Credentials**, create three separate keys:

| `.env` variable | Application restriction | API restriction |
|---|---|---|
| `GOOGLE_MAPS_SERVER_KEY` | IP addresses of your API server | Geocoding API, Routes API |
| `NEXT_PUBLIC_GOOGLE_MAPS_KEY` | Websites: `http://localhost:3000/*` and your domain | Maps JavaScript API |
| `EXPO_PUBLIC_GOOGLE_MAPS_KEY` | See the note below | Maps JavaScript API |

4. Restart the API, website and Expo.

The server key is secret and stays in the API. The other two are visible to users by design, so the restrictions are what protect them.

**Mobile note.** The app shows the map in a web view, so Android and iOS app restrictions do not apply to its key. Use a separate key limited to Maps JavaScript API with a low daily quota, or leave it empty to keep the open map in the app.

You can set only some of the keys. The server key controls search and routes. The other two control which map is drawn. Google's terms require its search results to be shown on a Google map, so set the keys together.

Nearby places always come from OpenStreetMap. Live traffic is not shown.
