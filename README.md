# SafeNav

Walking and driving navigation for Greece and the rest of Europe. Next to the fastest route, it
offers one that goes around flagged areas and, for walks after dark, a better-lit one. It runs as a
phone app (iPhone and Android) and as a website.

Built with Expo (React Native), MapLibre and OpenFreeMap maps, openrouteservice routing, and
Geoapify or Nominatim search. No map key is needed.

- [Development](#development)
- [Web app](#web-app)
- [Phone builds](#phone-builds)
- [How it works](#how-it-works)

## Development

```bash
npm install
cp .env.example .env   # add EXPO_PUBLIC_ORS_API_KEY, from https://account.heigit.org
npx expo run:ios       # or: npx expo run:android, or: npm run web
```

The map is native code, so the phone app needs a development build. Expo Go won't run it.

Before committing:

```bash
npm run typecheck
npm test
```

### Settings

All settings are environment variables, listed in `.env.example`. Never commit `.env`.

| Variable | Purpose |
| --- | --- |
| `EXPO_PUBLIC_ORS_API_KEY` | openrouteservice key. Needed unless the proxy is used. |
| `EXPO_PUBLIC_GEOAPIFY_API_KEY` | Optional. Search as you type. Without it, search uses Nominatim and runs when you press Search. |
| `EXPO_PUBLIC_API_BASE_URL` | The proxy, e.g. `https://safenav.<subdomain>.workers.dev/api`. Replaces both keys. |
| `EXPO_PUBLIC_PROXY_SEARCH` | `false` when the proxy has no Geoapify key. |
| `EXPO_PUBLIC_CRIME_FEED_URL` | Optional. A GeoJSON feed of flagged areas; see [Flagged areas](#flagged-areas). |
| `EXPO_PUBLIC_SAMPLE_ZONES` | `true` or `false` to override whether the sample areas are used. |

Anything starting with `EXPO_PUBLIC_` is built into the app, where anyone can extract it. For
builds you share, use the proxy instead of the keys.

## Web app

The website needs nothing installed. On an iPhone, Safari's Share > Add to Home Screen gives it an
icon and a full-screen window, without an Apple developer account.

One Cloudflare Worker serves the site and, under `/api`, the proxy in [server/](server/README.md).
The API keys stay on Cloudflare and never reach the browser.

### Publishing

The "Web app deploy" workflow publishes the site on every push to `main`. To set it up once:

1. Create a free Cloudflare account and open Workers & Pages once, so it picks your
   `workers.dev` address.
2. Under My Profile > API Tokens, create a token from the "Edit Cloudflare Workers" template.
3. In the GitHub repo, under Settings > Secrets and variables > Actions, add the token as
   `CLOUDFLARE_API_TOKEN` and your account ID (shown on the Workers & Pages overview) as
   `CLOUDFLARE_ACCOUNT_ID`. `EXPO_PUBLIC_ORS_API_KEY` must be there too.
4. Under Actions, run "Web app deploy". Its log prints the address,
   `https://safenav.<subdomain>.workers.dev`.

The workflow passes `EXPO_PUBLIC_ORS_API_KEY` (and `EXPO_PUBLIC_GEOAPIFY_API_KEY`, if set) to the
Worker as Cloudflare secrets. It stops without publishing if a key ever ends up in the site's code.

### Differences from the phone app

- Browsers stop GPS when the screen locks or you switch apps, so the page must stay open while
  navigating. The app says so when a trip starts.
- Right-click, or long-press on a phone, picks a point on the map.
- The sample flagged areas are always off.

### Building locally

```bash
npm run web          # development server
npm run build:web    # the files the Worker serves, in dist/
```

Files ending in `.web.tsx` or `.web.ts` replace their phone versions in the web build:
`MapCanvas.web.tsx` draws the map with MapLibre GL JS, and `locationUpdates.web.ts` uses browser
GPS. `scripts/web-postbuild.mjs` renames asset folders that Cloudflare would not upload.

## Phone builds

There are two ways to build the app for testers: on GitHub (free) or on Expo's servers (EAS).

### On GitHub

Two workflows add `SafeNav.apk` and `SafeNav.ipa` to the repo's Releases tab. Builds of the same
commit share one release.

1. Add `EXPO_PUBLIC_ORS_API_KEY`, or `EXPO_PUBLIC_API_BASE_URL`, under Settings > Secrets and
   variables > Actions.
2. Under Actions, run "Android sideload build" or "iOS sideload build".
3. Download the file from Releases.

**iPhone:** the `.ipa` is unsigned. AltStore Classic or SideStore signs it with a free Apple ID,
and it stops opening after 7 days unless refreshed there.

**Android:** the `.apk` is signed with Android's public test key until you add your own. Do that
before sharing it widely: anyone can sign an update with the test key, and changing keys later
means testers must uninstall first.

```bash
keytool -genkeypair -v -keystore safenav.keystore -alias safenav -keyalg RSA -keysize 4096 -validity 10000
base64 -i safenav.keystore | pbcopy
```

Save the copied text as the secret `ANDROID_KEYSTORE_BASE64` and the password as
`ANDROID_KEYSTORE_PASSWORD`. Keep the file and password somewhere safe outside the repo.

### On Expo's servers (EAS)

```bash
npx eas-cli@latest login
npx eas-cli@latest init     # paste the printed ID into EAS_PROJECT_ID in app.config.ts
npx eas-cli@latest env:set --environment preview --name EXPO_PUBLIC_API_BASE_URL --visibility sensitive

# Android: an APK to share by link
npx eas-cli@latest build --platform android --profile preview

# iPhone: uploads to TestFlight. Needs a paid Apple Developer account
npx eas-cli@latest build --platform ios --profile testflight --auto-submit
```

`.env` is not uploaded, so set every value the app needs with `env:set`. Keep the signing keys EAS
creates: without the Android key, testers would have to uninstall before installing an update.

## How it works

### Navigation with the screen locked

Guidance runs in `src/services/navigation/session.ts`, outside React, fed by a background location
task. It needs only "while using the app" permission: iOS uses the `location` and `audio`
background modes, Android a foreground service with a notification. If the system refuses, the app
falls back to foreground updates and tells the user to keep it open. Browsers have no background
location, so the web app always works this way.

### Flagged areas

Areas come from `src/services/avoidance/`:

- `SeedCrimeProvider` reads `src/data/greece_avoidance_zones.geojson`. Its scores are sample data
  with no source, so it runs in development only.
- `GeoJsonFeedCrimeProvider` reads `EXPO_PUBLIC_CRIME_FEED_URL`. Eurostat, data.gov.gr and EL.AS.
  publish tables by region, not street-level shapes. Join them to small boundaries and give each
  one a 0–100 `crimeScore`, a `source` and an ISO `updated` date before serving them. The app shows
  the source and date when someone taps an area.
- `OverpassLightingProvider` loads OpenStreetMap streets tagged `lit=no` around each trip when
  "Avoid poorly lit streets" applies: always, or from sunset to sunrise.

Areas are scored by crime and lighting only. Demographic data is deliberately not used.

### Street comparison

On foot, up to 10 km, and when "Avoid poorly lit streets" applies, `compareStreets.ts` also rates routes by recorded lighting, main roads and
nearby shops and services. Most streets have no lighting tag in OpenStreetMap, so the app shows how
much is not recorded. It does not know whether places are open.

Lighting and street data come from free public Overpass servers, which are often busy. When none
answers in time, the app plans routes without that data and says so. See
[server/README.md](server/README.md#street-data).

### Routing limits

Hosted openrouteservice avoids areas only for trips up to 150 km in a straight line, and each area
must be under 200 km² and 20 km across. When a detour isn't possible, the app says so instead of
labelling the fastest route as the safer one.
