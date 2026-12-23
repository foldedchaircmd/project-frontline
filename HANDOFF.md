# HANDOFF — Project Frontline

## Session snapshot
- Date: 2026-12-23
- Agent/session: Task 2a scaffold completion
- Repository and branch: `foldedchaircmd/project-frontline`, `main`
- Latest repository commit before this handoff refresh: `e28edc909b5d094832b206c777aadc81d7f43114`
- Working tree: clean after GitHub commits
- Next task: 2b — province data and adjacency rules

## Current project state
- Implemented: a minimal Vite + TypeScript + Vitest application scaffold.
- Current screen: branded Project Frontline development shell; reports “No theatre loaded. Seed 1.”
- Not implemented: theatre/map data, province graph, game simulation, units, combat, AI, economy, diplomacy or saving.
- Single-player prototype remains the priority; multiplayer is deferred.

## Work completed in Task 2a
- Added `package.json`, regenerated and committed `package-lock.json`.
- Current baseline tools: Vite 8.4.5, TypeScript 7.1.2, Vitest 5.1.2.
- Kept the application framework-free: plain TypeScript, HTML and CSS; no React or component framework.
- Added `src/sim/initialState.ts` for a small, validated initial state.
- Added `src/ui/renderInitialScreen.ts` and `src/main.ts` for the initial screen.
- Added strict TypeScript configuration and responsive base styling.
- Added tests for initial state validation and initial-screen markup.
- Added GitHub Actions CI to install, test, build, audit dependencies and refresh the lockfile.
- Removed the old React-specific scaffold files and the inherited unused dependency tree.
- Updated `README.md` and marked Task 2a complete in `docs/TASKS.md`.

## Upload note
The ZIP uploaded at the beginning of this session was not the claimed Session 2 project ZIP. It contained only the earlier documentation package (README, master prompt, handoff and docs) and had no `src/`, `tests/`, `package.json`, Vite configuration or lockfile. The missing scaffold was therefore created directly in this repository; no missing source files were assumed to exist in the uploaded archive.

## Verification
- GitHub Actions run: [Project checks #15](https://github.com/foldedchaircmd/project-frontline/actions/runs/51258415536)
- Node.js: 22.12.0; npm: 10.9.0.
- `npm install --package-lock-only`: passed; generated a fresh lockfile from the minimal manifest.
- `npm ci`: passed; 39 packages added, 40 audited.
- `npm test`: passed; 2 test files, 5 tests.
- `npm run build`: passed; Vite 8.4.5 production bundle generated.
- `npm audit --audit-level=high`: passed; 0 vulnerabilities.
- Note: the CI job generated the clean lockfile, ran the checks against it, then committed it as `bce236d829141470c0038750a8f3128c7e951e2c` with `[skip ci]`. The tested lockfile is the one now on `main`.
- Manual browser visual inspection at 1366×768 has not yet been performed. Responsive styles exist, but do not claim visual sign-off.

## Decisions and constraints
- Keep simulation rules independent from rendering.
- Use stable string IDs for provinces, factions, units and cities.
- Use deterministic seeded data where appropriate.
- Planned map renderer: Canvas 2D; keep map interactions and game rules outside the renderer.
- Preserve the deliberate, human-authored presentation standard in `docs/GAME_DESIGN.md`: avoid generic AI copy, template dashboards, arbitrary cards, excessive rounded UI, gradients, glow and decorative badges.
- Historical data must be sourced and distinguished from gameplay abstraction.
- The first historical scenario (war, year, theatre and factions) remains undecided.

## Next session — task 2b
1. Read this handoff, `docs/GAME_DESIGN.md`, `docs/TECHNICAL_DESIGN.md` and `docs/TASKS.md`; inspect the current repository before editing.
2. Implement roughly 12 test provinces with terrain, owner and adjacency.
3. Keep the first region intentionally compact and readable; it is a test theatre, not a full historical world map.
4. Validate unique IDs, symmetric adjacency, no self-neighbours and complete reachability from the selected starting province.
5. Add tests for all those invariants and make sure the dataset is easy to replace with researched historical scenario data later.
6. Do not start province rendering or click interactions yet; those are tasks 2c and 2d.
7. Run `npm ci`, `npm test`, `npm run build` and `npm audit --audit-level=high`; update this handoff with exact results.

## Suggested prompt for the next session
Continue Project Frontline from the current repository. Read `HANDOFF.md` and the design/task documents, verify the current main branch and work only on Task 2b: define a compact test theatre with about 12 provinces, terrain, owners and adjacency, then test unique IDs, symmetric adjacency, no self-neighbours and connectivity. Keep simulation data independent from rendering. Do not start Canvas rendering, province selection, combat or AI. Run all checks, preserve the clean dependency audit, and update `HANDOFF.md` before stopping.
