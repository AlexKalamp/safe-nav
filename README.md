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

Keys in `.env` can be extracted from a built app. Deploy the proxy (see "Web app" below, which
deploys it too) and set `EXPO_PUBLIC_API_BASE_URL` to `https://<your site>/api` instead.

## Builds for testers

Builds run on Expo's servers (EAS). Set up once:

```bash
npx eas-cli@latest login
npx eas-cli@latest init     # paste the printed ID into EAS_PROJECT_ID in app.config.ts
npx eas-cli@latest env:set --environment preview --name EXPO_PUBLIC_ORS_API_KEY --visibility sensitive
```

`.env` is not uploaded, so every value the app needs has to be set with `env:set`. Use
`EXPO_PUBLIC_API_BASE_URL` instead of the key once the proxy is deployed.

```bash
# Android: an APK to share by link
npx eas-cli@latest build --platform android --profile preview

# iPhone: uploads to TestFlight. Needs a paid Apple Developer account
npx eas-cli@latest build --platform ios --profile testflight --auto-submit
```

Keep the signing keys EAS creates. Without the Android key, testers would have to uninstall the
app before they could install an update.

### Builds on GitHub, without Expo or a paid Apple account

Two workflows build the app and add it to the repo's Releases tab. Builds of the same commit share
one release.

1. In the GitHub repo, open Settings > Secrets and variables > Actions and add
   `EXPO_PUBLIC_ORS_API_KEY`, or `EXPO_PUBLIC_API_BASE_URL` once the proxy is deployed.
2. Open Actions, choose "Android sideload build" or "iOS sideload build", then Run workflow.
3. Download `SafeNav.apk` or `SafeNav.ipa` from Releases.

The `.ipa` is unsigned. AltStore Classic or SideStore signs it with a free Apple ID, and it stops
opening after 7 days unless they refresh it.

The `.apk` is signed with Android's public test key until you add your own. Do that before sharing
it widely, because anyone can sign an update with the test key, and changing keys later means
testers must uninstall first:

```bash
keytool -genkeypair -v -keystore safenav.keystore -alias safenav -keyalg RSA -keysize 4096 -validity 10000
base64 -i safenav.keystore | pbcopy
```

Save the copied text as the secret `ANDROID_KEYSTORE_BASE64` and the password as
`ANDROID_KEYSTORE_PASSWORD`. Keep the file and password somewhere safe outside the repo.

## Web app

The same code runs in a browser, so people can use SafeNav without installing anything. On an
iPhone, Safari's Share > Add to Home Screen gives it an icon and a full-screen window. No Apple
account is needed.

One Cloudflare Worker serves the site and, under `/api`, the proxy in [server/](server/README.md),
so the API keys stay on Cloudflare and never reach the browser.

Set up once:

1. Create a free Cloudflare account and open Workers & Pages once, so it picks your
   `workers.dev` address.
2. Under My Profile > API Tokens, create a token from the "Edit Cloudflare Workers" template.
3. In the GitHub repo's Actions secrets, add it as `CLOUDFLARE_API_TOKEN`, and your account ID
   (on the Workers & Pages overview) as `CLOUDFLARE_ACCOUNT_ID`.
4. Open Actions, choose "Web app deploy", then Run workflow. The log of the publish step prints the
   site's address, `https://safenav.<your-subdomain>.workers.dev`.

After that, every push to `main` publishes the site again. The workflow passes your
`EXPO_PUBLIC_ORS_API_KEY` secret (and `EXPO_PUBLIC_GEOAPIFY_API_KEY`, if set) to the Worker as
Cloudflare secrets, and stops if a key ever ends up in the site's code. Without a Geoapify key,
search uses Nominatim and runs when you press Search.

Differences from the phone app:

- Browsers stop GPS when the screen locks or you switch apps, so keep the page open while
  navigating. The app says so when a trip starts.
- Right-click (or long-press on a phone) picks a point on the map.
- The sample crime areas are always off on the public site.

To try it locally:

```bash
npm run web          # development server
npm run build:web    # the files the Worker serves, in dist/
```

The map is drawn by `src/components/MapCanvas.web.tsx` (MapLibre GL JS) and browser GPS comes from
`src/services/navigation/locationUpdates.web.ts`. Files ending in `.web.tsx` or `.web.ts` replace
their phone versions in the web build only.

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
