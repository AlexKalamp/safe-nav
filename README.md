# SafeNav

Walking and driving directions for Greece and the rest of Europe that can steer around areas you
would rather avoid, such as streets with no lighting at night.

**Try it: https://safenav.kalampoukasalex.workers.dev**

SafeNav is free and open source (MIT licence), uses open data from OpenStreetMap, and needs no account.

## Features

- **Two routes side by side:** the fastest one and, when flagged areas lie on the way, one that goes
  around them, each with its time and distance.
- **Reported crimes along the way:** on walking routes, SafeNav asks about each reported street
  robbery or assault you would pass, and can go around that spot for this trip. It covers Athens,
  Piraeus and Thessaloniki, with a few reports from Patras, Heraklion, Volos and Rhodes.
- **Reported crimes on the map:** red dots show where they were reported. Tap one for the date and
  the report.
- **Your own areas to avoid:** press and hold on the map to mark one, and routes go around it.
- **Better-lit walks:** after dark, walking routes up to 10 km are compared by how much of each
  street has recorded lighting, how much is on main roads, and how many shops and services are
  nearby.
- **Turn-by-turn directions** with spoken instructions in English or Greek, automatic rerouting,
  and a warning when you get close to a flagged area.
- **Nearest help:** the safety screen lists the closest police, hospital, pharmacies and station in
  the ten biggest Greek cities, with directions in one tap.
- **Safety tools:** a button that calls 112, the European emergency number, and a one-time message
  that tells someone where you are going and when you expect to arrive, plus a tip about
  chain-snatching around stations.
- **Search suggestions as you type**, in Greek, English or Greek written in Latin letters.
- **Saved and recent places**, a choice of start point, light and dark themes, and metric or
  imperial units.
- **Walking or driving**, with options to avoid tolls, motorways and ferries.

## Using SafeNav

### In a browser

Open **https://safenav.kalampoukasalex.workers.dev** and allow location access.

To use it like an app on a phone:

- **iPhone:** in Safari, tap Share, then Add to Home Screen.
- **Android:** in Chrome, open the menu and tap Add to Home screen or Install app.

Keep the page open while navigating. Browsers stop location updates when the screen locks or you
switch apps.

### Phone app

The phone app keeps giving directions with the screen locked.

- **Android:** download `SafeNav.apk` from the [Releases](../../releases) page and open it on your
  phone. Android asks you to allow installs from your browser first.
- **iPhone:** SafeNav is not on the App Store. You can install `SafeNav.ipa` from the Releases
  page with [AltStore](https://altstore.io) or [SideStore](https://sidestore.io), which sign it
  with your own Apple ID. Apps installed this way stop opening after 7 days unless you refresh
  them there.

### Picking a destination

Type a place and pick a suggestion. If it isn't listed, tap Search for a wider search. Or press and hold on the map (right-click on a computer) and choose Directions
here or Avoid this area. Tap an area you marked to stop avoiding it. Tap any other shaded area on
the map to see why it is flagged, its source and when it was last updated.

## What SafeNav can and cannot tell you

SafeNav is a planning aid, not a guarantee of safety. Use your own judgement, and call 112 in an
emergency.

- **Lighting data is incomplete.** Most streets in OpenStreetMap have no lighting information, so
  the app shows how much of each route is not recorded. For the ten biggest Greek
  cities it is stored with the app and refreshed monthly. Elsewhere it comes from free public servers
  that are often busy; when they don't answer in time, the app says so and plans without it.
- **Reported crimes are a small part of what happens.** They come from news reports of the past 12
  months that name an exact place, which most don't. News covers some areas more than others, so a
  route with no reports is not proven safe. Each one links to its report. Official statistics for
  Greece are published by region, which is too coarse for routing.
- **Nearest help may be closed.** The places come from OpenStreetMap, which often has no opening hours
  and doesn't say which hospitals take emergencies.
- **Shops and services** are counted from OpenStreetMap. The app does not know whether they are
  open.
- **Detours have limits.** Routes that avoid areas are available for trips up to 150 km in a
  straight line. When a detour isn't possible, the app says so.

Areas are only ever flagged by crime or lighting. SafeNav does not use data about who lives in an
area.

## Privacy

- Your settings, saved places, recent searches and the list of areas you marked stay on your device.
  When you plan a route, the shapes to avoid near it are sent along with it.
- To plan a route, your start and end points are sent through the SafeNav server to
  [openrouteservice](https://openrouteservice.org). For lighting and street data, the area and route of
  your trip go to the SafeNav server. Outside the ten biggest Greek cities, and on very long walks, it
  passes them on to public [Overpass](https://wiki.openstreetmap.org/wiki/Overpass_API) servers.
- Opening the safety screen sends your position to the SafeNav server to find help nearby.
- The SafeNav server does not keep logs of these requests.
- While you type a place, the text and your position rounded to about 1 km go through the SafeNav
  server to openrouteservice for suggestions. A full search sends the text from your device to
  [Nominatim](https://nominatim.org).
- Map images come from [OpenFreeMap](https://openfreemap.org), which sees which part of the map you
  are viewing.
- Sharing a trip sends one message through your phone's share menu. SafeNav does not track you or
  update it later.

## Development

SafeNav is built with Expo (React Native) and TypeScript. Maps come from MapLibre and OpenFreeMap,
routes from openrouteservice, and search from openrouteservice and Nominatim.

### Running it

You need Node.js and a free openrouteservice key from https://account.heigit.org.

```bash
npm install
cp .env.example .env   # add EXPO_PUBLIC_ORS_API_KEY
npm run web            # in a browser
npx expo run:android   # or: npx expo run:ios, which needs a Mac with Xcode
```

The phone app uses native map code, so it needs a development build. Expo Go won't run it.

Before sending changes:

```bash
npm run typecheck
npm test
```

### Settings

Settings are environment variables, listed in `.env.example`.

| Variable | Purpose |
| --- | --- |
| `EXPO_PUBLIC_ORS_API_KEY` | openrouteservice key. Not needed when using the server. |
| `EXPO_PUBLIC_API_BASE_URL` | The SafeNav server, e.g. `https://<your-worker>.workers.dev/api`. Replaces the key. |
| `EXPO_PUBLIC_CRIME_FEED_URL` | Optional. A GeoJSON feed of flagged areas; see [Flagged areas](#flagged-areas). |

Anything starting with `EXPO_PUBLIC_` is built into the app, where anyone can read it. Builds you
share should use the server, which keeps the key private.

### The server

[server/](server/README.md) is a Cloudflare Worker that serves the web app and passes the app's
requests on to openrouteservice, with the key added, and Overpass. Its README explains how to deploy
your own.

### Project layout

| Path | Contents |
| --- | --- |
| `src/screens/`, `src/components/` | The map screen, settings and their parts. Files ending in `.web.tsx` replace their phone versions in the web app. |
| `src/services/routing/` | openrouteservice routing, search and the route comparison. |
| `src/services/avoidance/` | Sources of flagged areas, merged into one set. |
| `src/services/navigation/` | Turn-by-turn guidance, which keeps running with the screen locked. |
| `server/` | The Cloudflare Worker. |
| `tests/` | Unit tests. |

### Flagged areas

Areas come from providers in `src/services/avoidance/`:

- `OverpassLightingProvider` loads streets tagged `lit=no` in OpenStreetMap around each trip, when
  "Avoid poorly lit streets" is on or it is dark.
- `GeoJsonFeedCrimeProvider` reads the feed at `EXPO_PUBLIC_CRIME_FEED_URL`. Each feature needs a
  polygon, a 0–100 `crimeScore`, a `source` and an ISO `updated` date, which the app shows when
  someone taps the area.

A crime source with street-level detail is the most useful contribution this project could get.

### Navigation with the screen locked

Guidance runs in `src/services/navigation/session.ts`, outside React, fed by a background location
task. It needs only "while using the app" location permission: iOS uses the `location` and `audio`
background modes, Android a foreground service with a notification. If the system refuses, or in
a browser, the app uses foreground updates and asks the user to keep it open.

## Licence

SafeNav's code is released under the [MIT licence](LICENSE). Map data is © OpenStreetMap
contributors, available under the Open Database License, and the map style is from OpenFreeMap.
