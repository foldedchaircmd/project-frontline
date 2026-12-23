# HANDOFF — Project Frontline

## Session snapshot
- Date: 2026-12-23
- Agent/session: ChatGPT GitHub-connected implementation session
- Repository: `foldedchaircmd/project-frontline`
- Branch: `gameplay/simulation-clock`
- Base: `main` at `243bb7bb84ad0950b63ee12ec34470aabc7ba1de`
- PR #6: open draft against `main`; verify live head and CI before the next session.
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
- `createSimulationRuntime` creates a clock/world pair with aligned ticks.
- `advanceSimulation` advances clock time and applies one world reducer call per completed fixed tick.
- `advanceWorld` applies a specified number of deterministic steps in order. Reducers receive the next tick and must return new state without mutating input.
- Clock/world divergence and unsupported world schema versions are rejected.
- `src/sim/initialState.ts` retains a fresh fixed-step clock in the initial state.
- Tests cover clock behavior, world versioning, zero/one/multiple steps, determinism, accelerated frames, tick alignment, invalid state and reducer failure.
- README, technical design, task tracker and handoff updated.

### Not implemented yet
- The runner is not connected to the browser app or a live scenario.
- No calendar mapping or player-facing pause/speed controls.
- No formations, unit types, orders, movement, front drawing, pathfinding, supply, combat, cities/population, policies, diplomacy or AI.
- No troop pixel art is in the repository or connected to the renderer.
- The app remains a map viewer plus tested simulation primitives, not a playable game.

## Work completed this session
- Objective: connect fixed-step time to a deterministic, versioned world-step runner.
- Files changed:
  - `src/sim/runner.ts` (new)
  - `tests/runner.test.ts` (new)
  - `README.md`
  - `docs/TECHNICAL_DESIGN.md`
  - `docs/TASKS.md`
  - `HANDOFF.md`
- No geography, historical ownership, scenario data, map renderer or art assets changed.

## Verification
- Prior PR #6 code head `392ff9d1b0f0d7162b1e9ead02f392a3d355e39c` passed GitHub Actions Project checks run #43: 8 files / 50 tests, province data regeneration/no-diff, production build and dependency audit (0 vulnerabilities).
- Run #43 predates the world runner changes in this handoff. It does **not** verify the current branch head.
- No local `npm test`, build or browser visual inspection was run in this GitHub-connected session.
- Check the latest PR #6 workflow result before treating the runner changes as verified.

## Decisions and constraints
- The user's original Project Frontline Master Prompt is the canonical product and engineering specification. It supersedes improvised summaries or expanded roadmaps.
- One small, verifiable objective per session; inspect actual code/Git state first; preserve user work; no force-push/reset; update this handoff every session.
- Product: original 1914–1945, single-player-first real-time .io-style strategy with operational warfare depth and autonomous settlements.
- Use OpenFront/Crownage/HOI4 only as high-level references. Do not copy their code, distinctive UI, maps or artwork.
- The front is the main command instrument: front/fallback lines, offensive arrows/objectives, formation assignment and geography-aware orders should eventually support encirclement and controlled withdrawal.
- Population, available manpower and active military are distinct. Policies and doctrine influence mobilisation, production and army organisation; mass matters but must be constrained by supply, terrain, readiness and coordination.
- Towns develop autonomously; player projects/policies influence their growth. Cities, civilian morale and industry affect what the country can sustain.
- Supply heavily influences operations and combat. Avoid arbitrary hidden modifiers; explain outcomes using concrete causes.
- Troop-art direction: tiny, chunky, cute/readable low-resolution pixel figures made from a small number of large pixels, with very small sandbag clusters. Animation states should show advance, hold and defence. Do not use large detailed soldier sprites. Artwork is a presentation layer driven by simulation order/status. No sprite sheet has been committed.
- Fixed simulation ticks must be independent of rendering. Player and AI use the same simulation rules.
- Historical equipment, deployment and political claims require credible sources. Do not invent historical facts.
- Multiplayer stays deferred until the single-player core works.

## Next session — do this first
1. Implement the first real formation and order model on the existing 12-province synthetic test theatre. Do not wait for historical ownership research.
2. Acceptance criteria:
   - Define a minimal infantry formation with stable ID, faction ID, current province, personnel/strength, readiness/organisation and supply state fields only where needed for the first movement slice.
   - Define explicit hold and advance orders with validated, adjacent destinations. No teleporting or movement over a missing/non-neighbour edge.
   - Apply order state through the fixed-step runner using pure simulation functions.
   - Test both factions, invalid destinations, hold behavior, one-step movement/progress and deterministic repeatability.
   - Keep the data clearly labelled as synthetic gameplay fixture data, not a historical deployment.
3. Relevant files: `src/sim/runner.ts`, `src/sim/province.ts`, `src/data/testTheatre.ts`, new `src/sim/formation.ts`, and `tests/`.
4. Starting commands from the project root: `npm ci`, `npm test`, `npm run build`, `npm run dev`.

## Suggested prompt for the next session
Continue Project Frontline from the live `gameplay/simulation-clock` branch. Read the user's Master Prompt and this handoff, verify the branch head, PR #6 and CI, then implement only the first infantry formation and hold/advance order model on the synthetic 12-province test theatre. Make movement obey reciprocal province adjacency and use fixed-step simulation updates. Add focused tests, update the task list and handoff, and stop. Do not add historical deployments, large detailed sprites, supply/combat systems or unrelated UI in that session.
