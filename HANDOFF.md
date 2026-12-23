# HANDOFF — Project Frontline

## Session snapshot
- Date: 2026-12-23
- Agent/session: ChatGPT GitHub-connected implementation session
- Repository: `foldedchaircmd/project-frontline`
- Branch: `gameplay/simulation-clock`
- Base: `main` at `243bb7bb84ad0950b63ee12ec34470aabc7ba1de`
- PR #6: open draft against `main`; verify live head and latest workflow before next session.
- PR #4: open draft against `main`, faction/scenario data contract; not merged.
- PR #5: open draft against `gameplay/faction-scenario-foundation`, historical decision/source documentation; not merged.
- Gameplay branch is separate from PRs #4 and #5. Do not merge or overwrite them.
- Working tree: GitHub file/contents operations only; user's local checkout was not inspected or changed.

## Current project state

### Implemented and confirmed on main
- Vite + TypeScript browser application using a Canvas 2D renderer.
- Pan/zoom physical map of western and central Europe.
- Natural Earth 1:10m physical geography and modern Admin-1 province outlines.
- Province ownership helper functions and a 12-province synthetic test theatre.
- The 12-province theatre is fixture data, not a playable or historical scenario.

### Added on PR #6 branch
- `src/sim/clock.ts`: pure fixed-step simulation clock. Base step 1,000 ms; speeds 0 (pause), 1×, 2×, 4×; fractional accumulation; 250 ms frame-delta cap.
- `src/sim/runner.ts`: versioned generic world state (`schemaVersion`, `tick`, domain `data`).
- `createSimulationRuntime` creates an aligned clock/world pair.
- `advanceSimulation` advances elapsed time and applies one world reducer call per completed fixed tick.
- `advanceWorld` applies an explicit number of deterministic steps in order; each reducer receives the next tick and the previous reducer's returned state.
- Reducers are required to be pure and return new data. Runner imports no DOM, Canvas or browser APIs.
- Clock/world tick divergence, unsupported world versions, invalid step counts and tick overflow are rejected.
- `src/sim/initialState.ts` retains a fresh fixed-step clock in initial state.
- Tests cover clock timing, versioned world state, zero/one/multiple steps, deterministic repeatability, accelerated frames, alignment, invalid state and reducer failure.
- README, technical design, task tracker and this handoff are updated.

### Not implemented yet
- Runner is not connected to the browser app or a live scenario.
- No in-game calendar or player-facing pause/speed controls.
- No actual formations, unit types, orders, movement, front drawing, pathfinding, supply, combat, cities/population, policies, diplomacy or AI.
- No troop pixel art is in the repository or connected to the renderer.
- App remains a map viewer plus tested simulation primitives, not a playable game.

## Work completed this session
- Objective: establish deterministic, versioned world updates on the fixed-step clock.
- Files changed:
  - `src/sim/runner.ts` (new)
  - `tests/runner.test.ts` (new)
  - `README.md`
  - `docs/TECHNICAL_DESIGN.md`
  - `docs/TASKS.md`
  - `HANDOFF.md`
- No geography, historical ownership, scenario content, map renderer or art assets changed.

## Verification
- GitHub Actions Project checks run #50 passed: https://github.com/foldedchaircmd/project-frontline/actions/runs/51353480668
- Run #50 tested commit `46f7dd8acc46862a204caca427582be7b64bafdd`, which contains the runner, tests and task breakdown: `npm ci` passed; province data regeneration/no-diff passed; `npm test` passed (9 files / 64 tests); `npm run build` passed; `npm audit --audit-level=high` reported 0 vulnerabilities.
- Current PR head `748c6c811efad82eaa363cc334fd9eb7fc1c8f26` adds only the handoff update after run #50; no source, tests or task logic changed after the tested commit.
- No local commands or manual browser/visual checks were run in this GitHub-connected session.

## Decisions and constraints
- The user's original Project Frontline Master Prompt is the canonical specification. One small, verifiable task per session; inspect actual code/Git state first; preserve user work; no force-push/reset; update this handoff every session.
- Product: original 1914–1945, single-player-first real-time .io-style strategy with operational warfare depth and autonomous settlements.
- Use OpenFront/Crownage/HOI4 only as high-level references. Do not copy their code, distinctive UI, maps or artwork.
- Fronts, fallback lines, offensive arrows/objectives, formation assignment and geography-aware orders should support encirclement and controlled withdrawal.
- Population, available manpower and active military are distinct. Policies/doctrine influence mobilisation, production and organisation; mass matters but must be constrained by supply, terrain, readiness and coordination.
- Towns develop autonomously; player projects/policies influence growth. Cities, civilian morale and industry affect what the country can sustain.
- Supply heavily influences operations and combat. Explain outcomes through concrete causes.
- Troop-art direction: tiny, chunky, cute/readable low-resolution pixel figures built from a small number of large pixels, with tiny sandbag clusters. States show advance, hold and defence. Do not use large detailed soldier sprites. Art remains a presentation layer driven by simulation orders/status. No sprite sheet has been committed.
- Fixed ticks are independent of rendering. Player and AI use the same simulation rules.
- Historical equipment, deployment and political claims require credible sources. Do not invent historical facts.
- Multiplayer remains deferred until the single-player core works.

## Next session — do this first
1. Implement the first actual infantry formation and hold/advance order model using the synthetic 12-province test theatre. Do not wait for historical ownership research.
2. Acceptance criteria:
   - Define a minimal infantry formation with stable ID, faction ID, current province, personnel/strength and readiness/organisation fields appropriate to the first movement slice.
   - Define explicit hold and advance orders with validated adjacent destinations. No teleporting or movement over missing/non-neighbour links.
   - Apply order state through the fixed-step runner using pure simulation functions.
   - Test both factions, invalid destinations, hold behaviour, movement progress and deterministic repeatability.
   - Clearly label the data as synthetic gameplay fixture data, not historical deployment.
3. Relevant files: `src/sim/runner.ts`, `src/sim/province.ts`, `src/data/testTheatre.ts`, new `src/sim/formation.ts`, and `tests/`.
4. Starting commands: `npm ci`, `npm test`, `npm run build`, `npm run dev`.

## Suggested prompt for the next session
Continue Project Frontline from the live `gameplay/simulation-clock` branch. Read the user's Master Prompt and this handoff, verify the branch head, PR #6 and latest CI, then implement only the first infantry formation and hold/advance order model on the synthetic 12-province test theatre. Make movement obey reciprocal province adjacency and use fixed-step updates. Add focused tests, update the task list and handoff, and stop. Do not add historical deployments, large detailed sprites, supply/combat systems or unrelated UI in that session.
