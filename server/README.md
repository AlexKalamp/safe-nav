# SafeNav API proxy

A Cloudflare Worker that keeps the OpenRouteService and Geoapify keys out of the app, limits each
IP address to about 60 requests a minute, and caches OpenStreetMap street data for a day. The same
Worker serves the web app: the API is under `/api`, everything else is the site in `../dist`.

The "Web app deploy" GitHub workflow builds and deploys it (see the main README). By hand:

```bash
npm run build:web          # from the project folder: the site, in dist/
cd server
npx wrangler login
npx wrangler deploy
npx wrangler secret put ORS_API_KEY
npx wrangler secret put GEOAPIFY_API_KEY   # optional: without it, use EXPO_PUBLIC_PROXY_SEARCH=false
```

For the phone app, set `EXPO_PUBLIC_API_BASE_URL` to the printed URL followed by `/api`, remove
both API keys from `.env`, and rebuild. The Worker's cache needs a custom domain; on `workers.dev` it does nothing.

Anyone who finds the URL can still call it within the rate limit. It protects the keys, not the
quota, so watch usage in the provider dashboards.

Street lighting and street details come from Overpass (OpenStreetMap). The main server refuses
connections from Cloudflare, so the Worker tries public mirrors in turn (`OVERPASS_URLS` in
`src/index.ts`). They are free and often busy: when all of them fail, the app plans routes without
lighting data and says so. A result is cached for a day, so a second try in the same area is quick.
The `X-Overpass-Server` header names the mirror that answered, and an error lists each mirror's reason.
