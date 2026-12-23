# HANDOFF — Project Frontline

## Session snapshot
- Date: 2026-12-23
- Agent/session: ChatGPT GitHub-connected implementation session
- Repository: `foldedchaircmd/project-frontline`
- Branch: `gameplay/simulation-clock`
- Base: `main` at `243bb7bb84ad0950b63ee12ec34470aabc7ba1de`
- Latest commit: verify the live branch head before the next session.
- PR #4: open draft against `main`, faction/scenario data contract; not merged.
- PR #5: open draft against `gameplay/faction-scenario-foundation`, historical decision/source documentation; not merged.
- This gameplay branch is separate from PRs #4 and #5. Do not merge or overwrite either draft.
- Working tree: this session used GitHub file/contents operations; no local checkout was available or inspected.

## Current project state

### Implemented and confirmed on main
- Vite + TypeScript browser application using a Canvas 2D renderer.
- Pan/zoom physical map of western and central Europe.
- Natural Earth 1:10m physical geography and modern Admin-1 province outlines.
- Province ownership helper functions and a 12-province synthetic test theatre.
- The 12-province theatre is test fixture data, not a playable or historical scenario.

### Added on this branch
- `src/sim/clock.ts`: pure fixed-step simulation clock.
- Fixed step: 1,000 ms at 1×.
- Speed states: 0 (paused), 1×, 2× and 4×.
- Fractional elapsed time accumulates across render frames and is preserved across pause/resume and speed changes.
- Frame delta is capped at 250 ms to prevent a suspended browser tab causing a large catch-up burst.
- `src/sim/initialState.ts` now includes a fresh clock.
- Focused tests cover accumulation, frame-split determinism, speed changes, pause, frame-gap capping, invalid inputs and immutability.

### Not implemented yet
- No simulation runner applies fixed steps to a world state.
- No defined mapping from simulation ticks to minutes/hours/days.
- No player-facing pause/speed controls.
- No playable formations, movement, front drawing, pathfinding, combat, supply, cities/population, policies, diplomacy or AI.
- No pixel-art troop sprites are wired into the renderer.
- The app is still a map viewer with a tested simulation-time primitive, not a playable game.

## Work completed this session
- Objective: establish the fixed-step time foundation needed by movement, supply, production, city growth, combat and AI.
- Files changed:
  - `src/sim/clock.ts` (new)
  - `tests/clock.test.ts` (new)
  - `src/sim/initialState.ts`
  - `tests/initialState.test.ts`
  - `README.md`
  - `docs/TECHNICAL_DESIGN.md`
  - `docs/TASKS.md`
  - `HANDOFF.md`
- No application rendering, historical data, ownership or geography was changed.

## Verification
- Baseline main commit: `243bb7bb84ad0950b63ee12ec34470aabc7ba1de`; baseline Project checks run #40 passed.
- GitHub Actions Project checks run #43 passed on implementation head `392ff9d1b0f0d7162b1e9ead02f392a3d355e39c`: https://github.com/foldedchaircmd/project-frontline/actions/runs/51351851372
- Run #43: dependency installation passed; province-data regeneration/no-diff check passed; `npm test` passed (8 files / 50 tests); `npm run build` passed; `npm audit --audit-level=high` reported 0 vulnerabilities.
- The generated lockfile had no changes, so the workflow's lockfile commit step was skipped.
- No local commands or manual browser/visual checks were run in this GitHub-connected session.

## Decisions and constraints
- The user's original Project Frontline Master Prompt is the canonical product and engineering specification. It supersedes improvised summaries or expanded roadmaps.
- One small, verifiable objective per session; inspect actual code/Git state first; preserve user work; no force-push/reset; update this handoff every session.
- Product: original 1914–1945, single-player-first real-time .io-style strategy with operational warfare depth and autonomous settlements.
- Use OpenFront/Crownage/HOI4 only as high-level references. Do not copy their code, distinctive UI, maps or artwork.
- The front is the main command instrument: front/fallback lines, offensive arrows/objectives, formation assignment and geography-aware orders should eventually support encirclement and controlled withdrawal.
- Population, available manpower and active military are distinct. Policies and doctrine influence mobilisation, production and army organisation; mass matters but must be constrained by supply, terrain, readiness and coordination.
- Towns develop autonomously; player projects/policies influence their growth. Cities, civilian morale and industry affect what the country can sustain.
- Supply heavily influences operations and combat. Avoid arbitrary hidden modifiers; explain outcomes using concrete causes.
- Pixel-art formations should communicate advancing, holding and defending. Keep sprites and animation in the presentation layer; simulation state owns orders/status.
- Fixed simulation ticks must be independent of rendering. Player and AI use the same simulation rules.
- Historical equipment, deployment and political claims require credible sources. Do not invent historical facts.
- Multiplayer stays deferred until the single-player core works.

## Next session — do this first
1. Implement a deterministic simulation step runner that consumes the clock's fixed steps and advances versioned world state.
2. Acceptance criteria:
   - One clock step produces exactly one world update.
   - Multiple steps are applied in order without frame-rate coupling.
   - The same initial state and step sequence produce the same state.
   - The runner has no DOM/Canvas dependency.
   - Tests cover zero steps, one step, multiple steps and deterministic repeatability.
3. Relevant files: `src/sim/clock.ts`, `src/sim/initialState.ts`, `src/sim/`, `tests/`, `docs/TECHNICAL_DESIGN.md`.
4. Starting commands from the project root: `npm ci`, `npm test`, `npm run build`, `npm run dev`.

## Suggested prompt for the next session
Continue Project Frontline from the live `gameplay/simulation-clock` branch. Read the user's Master Prompt and this handoff, verify the current Git state and branch head, then implement only the deterministic simulation step runner. Run tests/build (or inspect the draft PR's CI if working remotely), update HANDOFF.md and stop. Do not start unrelated systems or claim the game is playable yet.
