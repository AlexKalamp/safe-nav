# SafeNav

Map-first walking and driving navigation for Greece and the rest of Europe. It offers a route
that goes around flagged areas next to the fastest route. The stack is Expo, MapLibre,
OpenFreeMap, openrouteservice and Geoapify/Nominatim.

## Setup

```bash
npm install
cp .env.example .env   # add EXPO_PUBLIC_ORS_API_KEY
npx expo run:ios       # or: npx expo run:android
```

MapLibre is native code, so the app needs a development build. Expo Go won't run it.

## Releases

Keys in `.env` can be extracted from a built app. Deploy the proxy in [server/](server/README.md) and set
`EXPO_PUBLIC_API_BASE_URL` instead.

## Checks

```bash
npm run typecheck
npm test
```

## Navigation with the screen locked

Guidance runs in `src/services/navigation/session.ts`, outside React, fed by a background
location task. It needs only "while using the app" permission: iOS uses the `location` and
`audio` background modes, Android a foreground service with a notification. If the system
refuses, the app falls back to foreground updates and tells the user to keep it open.

## Flagged areas

Areas come from `src/services/avoidance/`:

- `SeedCrimeProvider` reads `src/data/greece_avoidance_zones.geojson`. Its scores are sample
  data with no source, so it runs in development only. `EXPO_PUBLIC_SAMPLE_ZONES` overrides that.
- `GeoJsonFeedCrimeProvider` reads `EXPO_PUBLIC_CRIME_FEED_URL`. Eurostat, data.gov.gr and
  EL.AS. publish tables by region, not street-level shapes. Join them to small boundaries and
  give each one a 0–100 `crimeScore`, a `source` and an ISO `updated` date before serving them.
  The app shows source and date when someone taps an area.
- `OverpassLightingProvider` loads OpenStreetMap streets tagged `lit=no` around each trip
  when "Avoid poorly lit streets" applies: always, or from sunset to sunrise.

On foot, up to 10 km, `compareStreets.ts` also rates routes by recorded lighting, main roads and
nearby shops and services. Most streets have no lighting tag in OpenStreetMap, so the app shows
how much is not recorded. It does not know whether places are open.

Areas are scored by crime and lighting only. Demographic data is deliberately not used.

Hosted openrouteservice limits: avoid areas work only for trips up to 150 km in a straight
line, and each polygon must be under 200 km² and 20 km across. The app reports when a
detour isn't possible instead of mislabelling the fastest route.
