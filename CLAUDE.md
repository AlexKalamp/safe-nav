# SafeNav Greece/EU - Project Guide

## Tech Stack
- React Native (Expo) with TypeScript (strict mode, no `any`).
- Map provider: `@maplibre/maplibre-react-native` using free OpenFreeMap vector tiles (`https://tiles.openfreemap.org/styles/liberty` for light mode, `https://tiles.openfreemap.org/styles/positron` or dark style for dark mode). No map API key required.
- Routing engine: OpenRouteService (ORS) Directions API (`foot-walking` and `driving-car`) with native `options.avoid_polygons` support.
- Geocoding / Search: openrouteservice place search (Pelias) for suggestions while typing, Nominatim for a full search on submit.
- Geospatial helpers: `@turf/turf` (for combining active polygons into a `MultiPolygon` for ORS and calculating zone proximity alerts).
- Navigation & Audio: `expo-location`, `expo-speech` (English & Greek).

## Architecture & Conventions
- `src/services/routing/` — OpenRouteService implementation behind a `RoutingProvider` interface. Passes active avoidance polygons directly to `options.avoid_polygons` for true detour routing, while also supporting a standard "Fastest Route" request without `avoid_polygons` for comparison.
- `src/services/avoidance/` — Modular adapters (`CrimeDataProvider`, `DemographicDataProvider`, `LightingDataProvider`) merging into a unified GeoJSON avoidance engine.
- Flagged areas come only from sourced feeds (`EXPO_PUBLIC_CRIME_FEED_URL`) and OpenStreetMap lighting. There is no bundled crime dataset; tests use made-up zones in `tests/zoneFixture.ts`.
- `src/screens/` and `src/components/` — Minimalist, map-first UI. No social feeds, forums, or gamification.

## Commands
- Install deps: `npx expo install <pkg>`
- Typecheck: `npx tsc --noEmit`
- Prebuild native projects: `npx expo prebuild`

## Rules
- Never commit `.env` or hardcode API keys; always read from `process.env` / `app.config.ts`.
- Run `npx tsc --noEmit` after major edits to verify there are no TypeScript errors.