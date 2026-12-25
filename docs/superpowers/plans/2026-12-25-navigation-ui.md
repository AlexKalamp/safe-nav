# Navigation Screen Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the in-trip screen read like a modern navigation app: street-first turn banner with a "Then" row, direction arrow, greyed travelled route, free panning with Re-centre and Overview, arrival clock time, and a mute button.

**Architecture:** Pure helpers (step name, following step, route split) live next to the existing progress code and are unit-tested. `NavigationOverlay` is restyled; `MapScreen` lifts the navigation progress and follow state up to both map canvases (`MapCanvas.tsx` for phones, `MapCanvas.web.tsx` for browsers). Voice reads the live `settings.voice` so muting works mid-trip.

**Tech Stack:** Expo / React Native, TypeScript (strict, no `any`), MapLibre React Native v11, MapLibre GL JS 6, node:test via tsx.

**Spec:** `docs/superpowers/specs/2026-12-25-navigation-ui-design.md`

## Global Constraints

- One codebase for iOS, Android and web; no new dependencies.
- Every new label in English and Greek in `src/i18n/index.ts`.
- The area-ahead alert and the safety (112) button stay visible during navigation.
- SafeNav's own theme colours; no other app's branding.
- `npm run typecheck` and `npm test` pass after every task.

## Review Focus

- A route whose last step is the arrival: no "Then" row, banner shows arrival.
- Steps without a street name (ORS gives `"-"` or empty): banner falls back to the instruction.
- Reroute mid-trip: travelled grey part and "Then" row restart from the new route, no stale line.
- Panning, then a reroute: map stays unfollowed until Re-centre.
- Muting while a sentence is being spoken stops it at once; unmuting speaks only later instructions.

---

### Task 1: Step names and the step after next

**Files:**
- Modify: `src/services/routing/types.ts`, `src/services/routing/OpenRouteServiceProvider.ts`, `src/services/navigation/progress.ts`
- Test: `tests/routing.test.ts`, `tests/navigation.test.ts`

**Interfaces:**
- Produces: `RouteStep.name: string` (street name, `''` when ORS gives none or `"-"`); `Progress.followingStep: RouteStep | null` and `Progress.followingGapM: number` (metres from the next manoeuvre to the one after; `Infinity` when there is none).

- [ ] **Step 1: Failing tests.** In `routing.test.ts`, `parses step street names`: an ORS feature with steps named `'Egnatia'` and `'-'` parses to `name` `'Egnatia'` and `''`. In `navigation.test.ts`, `reports the step after next and the gap to it`: on a prepared route with steps at 0 m, 100 m, 160 m and arrival at 400 m, at 50 m along, `nextStep.startIndex` is the 100 m step, `followingStep` the 160 m step and `followingGapM` ≈ 60; at 300 m along, `followingStep` is `null` and `followingGapM` is `Infinity`.
- [ ] **Step 2:** `npm test` fails on both.
- [ ] **Step 3:** Read `name` in `parseFeature`; add the two fields in `getProgress`.
- [ ] **Step 4:** `npm test` passes.
- [ ] **Step 5:** Commit.

### Task 2: Split the route at the current position

**Files:**
- Modify: `src/services/navigation/progress.ts`
- Test: `tests/navigation.test.ts`

**Interfaces:**
- Produces: `splitRoute(route: NavigableRoute, alongM: number): { behind: Position[]; ahead: Position[] }`. Both share the cut point; `behind` is `[]` at 0 m, `ahead` is the last point only at the end.

- [ ] **Step 1: Failing test** `splits the route where the user is`: a straight 2-point 200 m route at 50 m gives `behind` of 2 points ending 50 m from the start and `ahead` starting at that same point; at 0 m `behind` is `[]`; beyond the end `ahead` has 1 point.
- [ ] **Step 2:** fails. **Step 3:** implement with turf `along`-style interpolation on `cumulativeM`. **Step 4:** passes. **Step 5:** Commit.

### Task 3: Live mute

**Files:**
- Modify: `src/hooks/useNavigation.ts`, `src/i18n/index.ts`

**Interfaces:**
- Produces: speech in `useNavigation` checks `callbacks.current.settings.voice` at speaking time; when `settings.voice` turns false, `Speech.stop()` runs. Labels `mute: 'Mute directions'`, `unmute: 'Unmute directions'` (Greek: `'Σίγαση οδηγιών'`, `'Κατάργηση σίγασης'`).

- [ ] **Step 1:** Implement (hook; no unit test: behaviour is checked in Task 6's browser run).
- [ ] **Step 2:** `npm run typecheck` passes. **Step 3:** Commit.

### Task 4: Overlay redesign

**Files:**
- Modify: `src/components/NavigationOverlay.tsx`, `src/screens/MapScreen.tsx`, `src/i18n/index.ts`

**Interfaces:**
- Consumes: Task 1 fields; Task 3 labels; `formatClock(date: Date): string` from i18n.
- Produces: new `NavigationOverlay` props `following: boolean`, `muted: boolean`, `onRecenter(): void`, `onOverview(): void`, `onToggleMute(): void`. Labels `then: 'Then'`, `recenter` (exists), `overview: 'Overview'`, `arrive: 'Arrive {time}'` with Greek.

- [ ] **Step 1:** Banner: arrow + distance left; street name (`step.name || step.instruction`) large, instruction small when a name exists; "Then <icon> <name or instruction>" row when `followingGapM <= 100` and `followingStep` is not the arrival. Banner colour: darker variant of the primary in both themes, white text.
- [ ] **Step 2:** Right edge: mute toggle above the safety button. "Re-centre" pill bottom-centre when `!following`.
- [ ] **Step 3:** Bottom bar: `14 min · 1.1 km · Arrive 21:42`; tapping toggles a row with Overview and End (End stays red).
- [ ] **Step 4:** `MapScreen`/`ActiveNavigation`: hold `following` (true at start) and `muted` (= `!settings.voice`, toggling saves `voice`); wire callbacks. Warning cards unchanged in behaviour, placed under the banner.
- [ ] **Step 5:** typecheck passes. **Step 6:** Commit.

### Task 5: Map behaviour

**Files:**
- Modify: `src/components/MapCanvas.tsx`, `src/components/MapCanvas.web.tsx`, `src/screens/MapScreen.tsx`

**Interfaces:**
- Consumes: Task 2 `splitRoute`; Task 4 `following`.
- Produces: new MapCanvas props `traveled: Position[]` (drawn grey, under nothing, above the route), `following: boolean`, `overviewKey: number` (fits the remaining route when it changes), `onUserPan(): void`. `ActiveNavigation` reports progress up via `onProgress(alongM: number)` so `MapScreen` can compute `traveled` with `splitRoute` on the current navigation route.

- [ ] **Step 1: Web:** follow only while `following`; a user drag/zoom/rotate (events with `originalEvent`) calls `onUserPan`. User marker becomes an arrow image (`map.addImage`, drawn on a canvas once) rotated by the travel bearing while navigating, the plain dot otherwise. `traveled` source/layer in grey (`#9AA5B1`, width 6) above `route-line`. `overviewKey` fits the bounds of `ahead` with the existing padding.
- [ ] **Step 2: Phone:** `trackUserLocation={navigating && following ? 'course' : undefined}`; `onTrackUserLocationChange` with `null` while navigating calls `onUserPan`; same `traveled` layer; `overviewKey` via `fitBounds`.
- [ ] **Step 3:** typecheck passes. **Step 4:** Commit.

### Task 6: Check in the browser and publish

- [ ] **Step 1:** `npm run build:web`; with the mock API server, run a phone-sized Playwright session: plan, Start, move the GPS twice. Expect: street name in banner, "Then" row near a close turn, grey travelled line, arrival clock time; drag the map → Re-centre appears, tap → follows again; Overview fits the route; mute toggles icon and stops speech.
- [ ] **Step 2:** `npx expo export --platform ios` and `--platform android` succeed.
- [ ] **Step 3:** Commit, push to `main-jiloo7` and `main`; confirm the web deploy succeeds.
