# Technical design

## Audit (2026-12-23)
The repository was initially empty. The session-one foundation documents are now committed; there is still no game code, package manifest, build script or open issue.

## Proposed stack (not yet built)
- TypeScript, Vite, Canvas 2D for the map, plain HTML/CSS for panels, Vitest for tests.
- Why: runs in a browser, is light on modest hardware, and the simulation can be tested without rendering.
- Revisit the renderer only if profiling shows Canvas 2D is too slow.

## Layout
- `src/sim/`: rules and state; no DOM imports.
- `src/data/`: factions, provinces, units, scenarios.
- `src/ai/`: reads and orders through the same interface as the player.
- `src/ui/`: rendering and input.

## Rules
- Fixed simulation tick, independent of frame rate.
- Stable string IDs; seeded randomness.
- Save data carries a version number.
