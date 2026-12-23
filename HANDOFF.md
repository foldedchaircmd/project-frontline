# HANDOFF — Project Frontline

## Session snapshot
- Date: 2026-12-23
- Branch: `geo-foundation` (for review against `main`, not merged), on top of `b5908f5879aa1b7ada309ccd408b7732887c805c`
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

## Integration check (second session, 23 Dec 2026)
- Bundle verified; imported commit `20f1593553ae0f18e3a1d7bcad8c636a01135a05`, parent matches `b5908f5`.
- Re-run: `npm ci`, 32/32 tests, build and audit (0 vulnerabilities) pass.
- `node scripts/build-geodata.mjs` reproduces the committed JSON byte for byte.
- Headless Chromium at 1366x768 and 390x780: no console errors, drag pans, wheel zooms. Pinch and real devices untested.
- Open issues: at phone size "Whole map" shows only the centre; some labels are clipped or covered by panels; median frame about 51 ms at close zoom in software rendering (not measured with a GPU).
- Task brief for the next step: `docs/TASK_2C_TERRAIN.md`.

## Not done
- Elevation, land cover, detailed hydrography; close zoom shows only rivers, lakes, coasts and peaks.
- Present-day geography, not 1914–1945. See `docs/TECHNICAL_DESIGN.md`.
- Province geometry, ownership colours, settlements.

## Next
2c-terrain: add Copernicus DEM GLO-90 relief for a small test window first (for example the Alps), measure tile sizes, then decide the tiling format. The download hosts were not reachable from this session's sandbox.
