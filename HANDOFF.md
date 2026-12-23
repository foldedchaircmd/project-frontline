# HANDOFF — Project Frontline

## Session snapshot
- Date: 2026-12-23
- Agent/session: Task 2b province model and validation
- Repository and branch: `foldedchaircmd/project-frontline`, `main`
- Base commit: `eef8334dcbf990f165391980e1c92f1bff4b8822`
- Implementation commit: recorded in Git history after this handoff commit
- Current milestone: Task 2b complete; next is Task 2c

## Current project state
- Vite + TypeScript + Vitest scaffold is in place.
- Added a 12-province invented test theatre with two factions, six provinces per faction, and all six supported terrain types.
- Added reusable theatre validation for IDs, owners, terrain, neighbour references, duplicate/self links, reciprocal adjacency and connectivity.
- No map rendering, province selection, unit movement, combat, AI, economy, cities or diplomacy systems have been implemented.

## Work completed in Task 2b
- Added `src/sim/province.ts`: faction, province, theatre and structured validation issue types, plus `validateTheatre`.
- Added `src/data/testTheatre.ts`: 12 invented provinces arranged as 3 rows of 4; 6 owned by `west`, 6 by `east`.
- Added `tests/province.test.ts`: valid and invalid fixture coverage, disconnected graph coverage, one-way edge handling, supported terrain coverage and ownership balance.
- Updated `tsconfig.json` so both source and tests are type-checked.
- Updated `README.md`, `docs/TASKS.md` and `docs/TECHNICAL_DESIGN.md`.
- Hardened validation beyond the supplied ZIP by rejecting blank/whitespace faction, province and neighbour IDs. Connectivity only follows reciprocal edges.

## Verification
- Source ZIP: `project-frontline-task2b.zip` inspected; contained the expected 7 source/documentation files.
- The ZIP's reported local results (not independently accepted as GitHub CI): 3 test files / 18 tests, build passed, audit reported zero vulnerabilities, browser opened at 1366×768.
- This repository's GitHub Actions run for the integrated commit must be checked before treating the changes as verified.
- No map visual sign-off is claimed; this task does not render the provinces.

## Known limitations
- The 12 provinces are invented fixture data, not a historical theatre.
- The test theatre is not loaded by the application screen.
- There is no province geometry, city model or city marker yet.
- The current starter-screen status text says “SIMULATION ENGINE INITIALIZED”; replace it when the theatre/map screen is implemented, because the full simulation is not present.
- Historical scenario selection remains undecided.

## Next task: 2c — strategic map rendering
1. Read this handoff plus `docs/GAME_DESIGN.md`, `docs/TECHNICAL_DESIGN.md` and `docs/TASKS.md`.
2. Inspect the current repository and existing province data before editing.
3. Draw the 12 provinces using the 3×4 fixture layout from `src/data/testTheatre.ts`.
4. Keep geometry, faction colour mapping and drawing code in `src/ui/`; do not put rendering properties into the simulation model.
5. Use restrained, distinctive cartography and clear faction fills/borders. Mark the two urban provinces as settlements without inventing a city simulation.
6. Verify that borders and urban markers remain readable at 1366×768. Do not add province click interactions yet; that is Task 2d.
7. Run `npm ci`, `npm test`, `npm run build` and `npm audit --audit-level=high`, then update this handoff with exact results.

## Suggested prompt for the next session
Continue Project Frontline from the current `main` branch. Read `HANDOFF.md` and the design/task documents, verify the actual repository state, and work only on Task 2c: render the 12 test provinces as a readable strategic map with ownership colours and clear urban settlement markers. Keep layout and rendering in `src/ui/`, preserve the domain/data separation, and avoid generic dashboard styling. Do not implement province clicks, movement, combat or AI. Run all checks, inspect the page at 1366×768, and update the handoff before stopping.
