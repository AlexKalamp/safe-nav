# SafeNav Worker

One Cloudflare Worker that:

- serves the web app (the files in `../dist`);
- answers the app's API calls under `/api`, adding the openrouteservice and Geoapify keys so they
  never reach a browser or phone;
- limits each IP address to about 60 API requests a minute;
- caches OpenStreetMap street data for a day.

## Deploying

The "Web app deploy" GitHub workflow does this on every push to `main`; see the
[main README](../README.md#publishing). By hand:

```bash
npm run build:web          # from the project folder: the site, in dist/
cd server
npx wrangler login
npx wrangler deploy
npx wrangler secret put ORS_API_KEY
npx wrangler secret put GEOAPIFY_API_KEY   # optional
```

Without a Geoapify key, build the app with `EXPO_PUBLIC_PROXY_SEARCH=false` so search uses
Nominatim.

For phone builds, set `EXPO_PUBLIC_API_BASE_URL` to the Worker's address followed by `/api`,
remove both keys from `.env`, and rebuild.

## API

| Request | Upstream |
| --- | --- |
| `POST /api/directions/foot-walking` or `/driving-car` | openrouteservice directions |
| `GET /api/autocomplete?text=…` | Geoapify autocomplete |
| `POST /api/overpass/unlit` with `{ "bbox": [w, s, e, n] }` | Streets tagged `lit=no` |
| `POST /api/overpass/streets` with `{ "lines": [[[lng, lat], …]] }` | Streets and places along routes |

The Overpass endpoints build their queries from these fields and never accept a raw query.

Anyone who finds the address can call the API within the rate limit. The Worker protects the keys,
not the quota, so watch usage in the provider dashboards.

## Street data

The main Overpass server refuses connections from Cloudflare, so the Worker tries public mirrors
in turn (`OVERPASS_URLS` in `src/index.ts`). They are free and often busy. When every mirror fails,
the error lists each one's reason, and the app plans routes without that data.

A successful answer is cached for a day, and the Worker finishes slow requests after the app has
stopped waiting, so a second try in the same area is usually quick. The `X-Overpass-Server` header
names the mirror that answered.
