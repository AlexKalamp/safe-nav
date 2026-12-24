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
