# SafeNav server

A Cloudflare Worker that:

- serves the web app (the files in `../dist`);
- answers the app's requests under `/api`, adding the openrouteservice and Geoapify keys so they
  never reach a browser or phone;
- limits each IP address to about 60 API requests a minute;
- caches OpenStreetMap street data for a day.

It does not log requests.

## Deploying your own

You need a free Cloudflare account and an openrouteservice key. A Geoapify key is optional.

```bash
npm run build:web          # from the project folder: builds the web app into dist/
cd server
npx wrangler login
npx wrangler deploy
npx wrangler secret put ORS_API_KEY
npx wrangler secret put GEOAPIFY_API_KEY   # optional
```

Without a Geoapify key, build the web app with `EXPO_PUBLIC_PROXY_SEARCH=false`, so search uses
Nominatim.

For phone builds, set `EXPO_PUBLIC_API_BASE_URL` to the Worker's address followed by `/api` and
leave both keys out of `.env`.

The "Web app deploy" workflow in `.github/workflows/` does the same on every push to `main`. It
needs the repository secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` and
`EXPO_PUBLIC_ORS_API_KEY`, and skips publishing without them.

## API

| Request | Upstream |
| --- | --- |
| `POST /api/directions/foot-walking` or `/driving-car` | openrouteservice directions |
| `GET /api/autocomplete?text=…` | Geoapify autocomplete |
| `GET /api/incidents` | None: the database in `src/incidents.json` |
| `POST /api/help` with `{ "near": [lng, lat] }` | None: the nearest police, hospital, pharmacies and station, in the cities below |
| `POST /api/overpass/unlit` with `{ "bbox": [w, s, e, n] }` | Streets tagged `lit=no` |
| `POST /api/overpass/streets` with `{ "lines": [[[lng, lat], …]] }` | Streets and places along routes |

The Overpass endpoints build their queries from these fields and never accept a raw query.

Anyone who finds the address can call the API within the rate limit. The Worker protects the keys,
not the providers' quotas.

## Reported crimes

`src/incidents.json` lists street robberies and assaults from news reports, and `GET /api/incidents`
serves it, so phones get updates without a new version of the app. What goes in:

- robberies and assaults in public, at a named junction, square, station or building. A long street
  or a neighbourhood is not exact enough;
- each incident once, however many sites report it, with a link to one report;
- the date, type and place only. Nothing about suspects or victims.

`radiusM` is how far from the point still counts as the place. Incidents stop showing after 12
months. To update, run `node scripts/collect-incidents.mjs` from the project folder, read the reports
it lists, add the ones that fit, set `updated`, and run `npm test`.

## Street data

Lighting, street types, places and nearest help come from OpenStreetMap. For the ten biggest Greek cities
(`STREET_CITIES` in `src/streetCells.ts`) the Worker answers from its own files, marked with the
header `X-Street-Data: own`. The "Web app deploy" workflow builds them once a month from Geofabrik's
extract of Greece and publishes them with the site. By hand, with `osmium-tool` installed:

```bash
npx tsx scripts/build-street-data.ts greece-latest.osm.pbf   # after npm run build:web
```

Everywhere else, on very long walks, or without the files, the Worker asks public Overpass mirrors in
turn (`OVERPASS_URLS` in `src/index.ts`). They are free and often busy. When every mirror fails, the
error lists each one's reason, and the app plans routes without that data. A successful answer is
cached for a day, and `X-Overpass-Server` names the mirror. The main Overpass server refuses
connections from Cloudflare.
