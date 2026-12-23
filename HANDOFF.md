# HANDOFF — Project Frontline

## Session snapshot
- Date: 2026-12-23
- Branch: `main`, on top of `b5908f5879aa1b7ada309ccd408b7732887c805c`
- Milestone: 2c-geo (real geographic foundation) implemented. Task 2c (provinces by owner) is not done. Task 2d not started.
- Worked from a fresh clone. Any uncommitted files from the earlier Claude Code session were not available; compare that local directory before merging.

## Implemented
- `scripts/build-geodata.mjs` and `public/geo/central-europe.json` (Natural Earth v5.1.2).
- `src/geo/geography.ts`: physical-only data types.
- `src/ui/map/`: camera (pan, zoom, clamping), Canvas 2D atlas drawing, pointer, pinch and keyboard input.
- Map screen replaces the empty starter screen (and its false "simulation engine" status).
- Tests for data, camera and screen markup. Task 2b model and tests are unchanged.
- Added `@fontsource/old-standard-tt` and dev dependency `@types/node`.

## Verification
- `npm test`: 5 files, 32 tests pass. `npm run build`: passes. `npm audit --audit-level=high`: 0 vulnerabilities.
- Rendered in headless Chromium at 1366×768 (whole map and two closer zooms) and 390×780 (whole map); no console errors. Touch pinch was not tested on a device.

## Not done
- Elevation, land cover, detailed hydrography; close zoom shows only rivers, lakes, coasts and peaks.
- Present-day geography, not 1914–1945. See `docs/TECHNICAL_DESIGN.md`.
- Province geometry, ownership colours, settlements.

## Next
2c-terrain: add Copernicus DEM GLO-90 relief for a small test window first (for example the Alps), measure tile sizes, then decide the tiling format. The download hosts were not reachable from this session's sandbox.
