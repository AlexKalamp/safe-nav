# SafeNav API proxy

A Cloudflare Worker that keeps the OpenRouteService and Geoapify keys out of the app, limits each
IP address to about 60 requests a minute, and caches OpenStreetMap street data for a day.

```bash
cd server
npx wrangler login
npx wrangler deploy
npx wrangler secret put ORS_API_KEY
npx wrangler secret put GEOAPIFY_API_KEY
```

Put the printed URL in the app's `.env` as `EXPO_PUBLIC_API_BASE_URL`, remove both API keys from
that file, and rebuild. The Worker's cache needs a custom domain; on `workers.dev` it does nothing.

Anyone who finds the URL can still call it within the rate limit. It protects the keys, not the
quota, so watch usage in the provider dashboards.
