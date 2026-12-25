# Navigation screen redesign

## Intent

Make the screen shown during a trip look and behave like a modern navigation app (Google Maps,
Apple Maps, Waze), on the phone apps and the website, so it can be read at a glance while
walking or driving.

## Goals

- **Turn banner:** big arrow and distance; the street name as the main text, the full
  instruction on a smaller line. A "Then <arrow> <street>" row when the turn after next comes
  within about 100 m of the next one.
- **Map:** the user's position is a direction arrow, not a dot. The route already travelled is
  grey, the route ahead stays bold. Moving the map by hand stops following; a "Re-centre" button
  brings it back.
- **Bottom bar:** time left, distance left and arrival time as a clock time. Tapping it reveals
  "Overview" (fit the whole remaining route) and "End".
- **Buttons:** mute/unmute spoken directions next to the safety button.
- **Warnings** (reroute failed, area ahead, keep the page open, reroute notices) keep their
  behaviour, restyled to match.

## Non-goals

- Lane guidance, speed limits and junction pictures: openrouteservice does not provide them.
- Changes to route planning, the route options sheet or rerouting logic.

## Anti-goals

- Hiding safety information: the area-ahead alert and the 112 safety button stay visible.
- Copying another app's branding, colours or icons; the look follows SafeNav's own theme.

## Constraints

- One codebase for iOS, Android and web; web uses `MapCanvas.web.tsx`, phones `MapCanvas.tsx`.
- Browsers have no compass, so the arrow follows the direction of travel on the web.
- Voice runs in `NavigationSession`; muting must also stop speech in progress.
- English and Greek texts for every new label.

## Approaches

1. **Restyle the existing overlay and map in place (chosen).** Reuses the session, progress and
   reroute logic; only `NavigationOverlay`, the two map canvases, the step data and settings
   change. Smallest change, same behaviour on all platforms.
2. **Adopt a navigation SDK** (e.g. a MapLibre-based navigation UI). Gives a polished screen
   but is native-only, so the website would still need this work, and it replaces the tested
   guidance logic.
3. **A separate full-screen navigation screen.** Cleaner separation, but duplicates the map and
   gains nothing over 1 for the user.

The user approved the design as proposed, which is approach 1.

## Left to the builder

- Exact sizes, spacing and banner colour within the existing theme (the banner may move from
  the primary blue to a darker green-blue for contrast, light and dark mode).
- How the travelled part of the route is drawn (split the line at the current position).
- Whether mute is a session setting or saved in settings (builder's call: saved, it is a
  preference).
