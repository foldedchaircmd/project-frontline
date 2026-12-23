# HANDOFF — Project Frontline

## Session snapshot
- Date: 2026-12-23
- Implementation branch: `terrain/alps-elevation`, based on the merged geography foundation on `main`.
- Audit branch: `terrain/dem-source-audit`.
- Milestone: Task 2c-terrain implementation for one Alps sample. It is not a European-wide DEM rollout and has not been merged.

## Existing foundation
- Vite + TypeScript + Vitest, Node.js 22.12.0 or newer.
- Natural Earth v5.1.2 physical geography in `public/geo/central-europe.json`.
- Canvas 2D atlas renderer with pan, zoom, rivers, lakes, range labels and peak labels.
- Geography foundation merged to `main` in PR #1.

## Terrain implementation on this branch
- `scripts/build-terrain.py` downloads the N45 E006 Copernicus GLO-90 COG to a temporary runner directory, validates it, and emits a signed Int16 little-endian grid, a feathered hillshade PNG and metadata.
- `src/geo/terrain.ts` exposes a DOM-free `elevationAt(lat, lon)` API with bilinear interpolation and NoData handling.
- Canvas relief is bounded to the sample tile, clipped to existing land geometry, and hidden at overview zoom.
- `.github/workflows/terrain-build.yml` processes and commits only derived assets using the workflow token.
- The original COG is not committed. The full source audit remains separate on `terrain/dem-source-audit`.

## Verification state (2026-12-23)
- Copernicus terrain build workflow passed: GitHub Actions run 51298589548. It downloaded and validated the source, generated the Int16 grid, reprojected hillshade, wrote metadata, and committed the three derived assets.
- Project CI passed on draft PR #2: 43 tests, TypeScript/Vite production build, and `npm audit --audit-level=high` (run 51299159604).
- The PR remains a draft and is not merged.
- Desktop/mobile browser screenshot review has not yet been performed. Do not describe the rendering as visually approved until screenshots are actually inspected.

## Data and attribution
- Source: Copernicus DEM GLO-90, tile `Copernicus_DSM_COG_30_N45_00_E006_00_DEM`.
- The product is a Digital Surface Model, not bare-earth terrain.
- The sample GeoTIFF tags did not identify the vertical datum; EGM2008 is based on the Copernicus product specification.
- Required source notice and licence link are shown in the app. See `docs/TASK_2C_TERRAIN.md`.

## Not done
- European-wide elevation coverage or processing all candidate tiles.
- Land cover, detailed hydrography, province geometry, ownership colours, settlements and simulation systems.
