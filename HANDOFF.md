# HANDOFF — Project Frontline

## Session snapshot

- Date: 2026-12-23
- Agent/session: ChatGPT GitHub-connected repository session
- Repository: `foldedchaircmd/project-frontline`
- Branch: `main`
- Latest feature merge: `db1293a85bf281ef82f161bf792262e263fbe5d4` (PR #3)
- Working tree: GitHub-only session; the user's local checkout was not inspected after the merge. Last reported local state was clean on `gameplay/provinces` at `059210c`.

## Current project state

### Implemented and confirmed

- Vite + TypeScript browser application using a Canvas 2D map renderer.
- Pan and zoom physical map of western and central Europe, sourced from Natural Earth 1:10m.
- Regional-zoom modern Natural Earth Admin-1 province boundaries.
- Pinned Natural Earth v5.1.2 source with SHA-256 verification.
- 1,357 geographic features: 1,257 Polygon and 100 MultiPolygon features; 1,572 polygon parts, 1,615 rings and 43 interior holes.
- GeoJSON Polygon/MultiPolygon nesting, closed rings and interior holes are validated by tests.
- Immutable scenario ownership helper functions are present.
- PR #3 was approved by the project owner for the current map milestone and merged into `main`.
- README now describes the current province layer and the unimplemented systems accurately.

### Partially implemented

- Province boundaries are visible at regional zoom, but provinces are not selectable or inspectable.
- Ownership data structures exist, but no dated historical ownership is assigned.
- The current geographic layer is modern administrative geography, not 1914–1945 political boundaries.

### Not implemented

- Province selection and inspection UI.
- Historical scenario definitions, historical ownership colours and country start positions.
- Terrain gameplay data, relief and land cover.
- Main menu, map selector, scenario setup, Historical/Randomized modes, options and difficulty setting.
- Simulation time, playable formations, movement, supply, combat, AI, city development and save/load.
- Multiplayer (intentionally deferred).

## Work completed this session

- Objective: close out the owner-approved geographic province implementation.
- Marked PR #3 ready for review.
- Corrected the stale README, which incorrectly said no provinces were displayed.
- Updated the PR description to record owner approval and the latest verification state.
- Merged PR #3 into `main` using a merge commit.
- Merge commit: `db1293a85bf281ef82f161bf792262e263fbe5d4`.

## Verification

- GitHub Actions run #38, on head `2ab579607e5d1e66afe9cbb2c81952beb24ea361`: passed.
- Province data regeneration and checksum verification: passed.
- Tests: 7 files / 40 tests passed.
- Production build: passed.
- `npm audit --audit-level=high`: 0 vulnerabilities.
- Latest GitHub main branch was verified to point to merge commit `db1293a`.
- Map visual approval: supplied by the project owner. This session did not independently capture browser screenshots or run a local browser inspection.
- Local test/build commands were not run in this GitHub-connected session.

## Decisions and constraints

- Product direction: an original, browser-based .io-style strategy game with accessible real-time territorial play and deeper operational warfare systems.
- Single-player first. Do not build multiplayer now.
- OpenFront.io is a high-level design reference, not the current codebase or a GitHub parent. Project Frontline is a separate repository and implementation.
- Planned game setup: Historical mode uses real countries and dated scenario data; Randomized mode generates fictional factions and geography-aware starts with a reproducible seed.
- Future maps should be data-driven and selectable, but build only the current western/central Europe theatre for now.
- Difficulty should primarily change AI decision quality and pressure; do not give AI hidden resources or arbitrary combat advantages.
- The working title Project Frontline is temporary.
- Modern Natural Earth administrative boundaries must not be presented as historical borders. Historical ownership needs a separately sourced, dated scenario dataset.
- Avoid generic dashboard styling and AI-sounding copy. Preserve a distinctive, map-led .io game experience.

## Next session — do this first

1. Implement province selection and inspection (Task 2d); do not expand the geographic dataset.
2. Acceptance criteria:
   - Clicking inside a province selects the correct stable province ID.
   - Polygon, MultiPolygon and interior-hole geometry are handled correctly.
   - A drag or pinch gesture does not accidentally select a province.
   - The inspection UI displays the available province name and country metadata.
   - Terrain and owner are shown only when scenario data exists; otherwise mark them as unassigned/unknown rather than inventing values.
   - Selection remains correct after pan, zoom and resize; add focused tests for hit-testing and interaction.
3. Relevant files: `src/ui/map/provinceLayer.ts`, `src/ui/map/mapView.ts`, `src/ui/map/camera.ts`, `src/ui/map/drawMap.ts`, `src/geo/provinceGeometry.ts`, `src/ui/renderMapScreen.ts`, `src/styles.css`, and `tests/`.
4. Starting commands from the project root:
   ```powershell
   npm ci
   npm test
   npm run build
   npm run dev
   ```
   Node.js 22.12.0 or newer is required.

## Suggested prompt for the next session

Continue Project Frontline. First read this HANDOFF.md and the project master brief. Verify the current Git state and the claims above. Work only on Task 2d: province selection and inspection. Preserve the existing Canvas 2D architecture, add focused tests for geometry hit-testing and pointer interaction, run the relevant checks, and update HANDOFF.md before stopping. Do not expand geography, implement unrelated menus, or start simulation systems in this task.
