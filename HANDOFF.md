# HANDOFF — Project Frontline

## Session snapshot
- Date: 2026-12-23
- Agent/session: ChatGPT GitHub-connected implementation session
- Repository: `foldedchaircmd/project-frontline`
- Branch: `gameplay/simulation-clock`
- Latest tested implementation commit before this handoff-only update: `222ae25f593b74541a7e25437edc3969a4f08f24`.
- PR #6: open draft against `main`; this branch contains the first map-connected infantry command exercise. Verify the live head and CI before continuing.
- PR #4: open draft against `main`, faction/scenario data contract; not merged (head `932e2e5a0d89aec0cdafe2c78f46ac4a4ac52134`).
- PR #5: open draft against `gameplay/faction-scenario-foundation`, historical decision/source documentation; not merged (head `1fb3967e7da2ac5cdc777b6549e2d70b6b89f092`).
- PR #6 is based directly on `main` at `243bb7bb84ad0950b63ee12ec34470aabc7ba1de`; it is intentionally separate from PRs #4 and #5. Do not merge or overwrite them.
- Working tree: GitHub contents API only; user's local checkout was not inspected or changed.

## Current project state

### Implemented and confirmed on main
- Vite + TypeScript browser application using a Canvas 2D renderer.
- Pan/zoom physical map of western and central Europe.
- Natural Earth 1:10m physical geography and modern Admin-1 province outlines.
- Province ownership helper functions and a 12-province synthetic test theatre.
- The 12-province theatre is fixture data, not a playable or historical scenario.

### Added on PR #6 branch
- Fixed-step clock and versioned deterministic world-step runner.
- `src/sim/formation.ts`: first infantry formation data model with stable IDs, faction ownership, current province, personnel/maximum personnel, organisation, order and movement progress.
- Explicit `hold` and `advance` orders. Hold cancels movement and resets progress.
- Advance is limited to an adjacent, reciprocal, friendly-held province. Enemy-held provinces are blocked until attack orders/combat are implemented; movement does not silently occupy hostile territory.
- A one-province advance takes four simulation ticks as a provisional gameplay abstraction, not historical time.
- Formation updates process in stable ID order and preserve roster/display order.
- `src/data/testFormations.ts` provides two synthetic opposing infantry formations for the command exercise only.
- `src/data/testMapPositions.ts` places those synthetic province IDs at clearly labelled, fictional anchors on the existing Europe atlas. These are not real province centroids or historical positions.
- `src/ui/map/infantryLayer.ts` draws tiny chunky pixel infantry figures with a two-frame march cycle, faction-colour tunics and a small sandbag cue for a holding formation. Rendering is a presentation layer; the sandbag cue is not an entrenchment mechanic.
- `src/ui/map/mapView.ts` now runs the fixed-step simulation in the browser, supports map-marker/command-strip selection, live tick and pause/1×/2×/4× controls, Hold, and Advance to an adjacent friendly test province.
- `src/ui/renderMapScreen.ts` and `src/styles.css` provide a compact field-command strip alongside the existing pan/zoom Europe map.
- Automated tests cover map-anchor presence and movement interpolation, in addition to the simulation tests.

### Not implemented yet
- The two synthetic formations are not historical forces and the map anchors are not actual province geometry or ownership.
- No player-drawn front, fallback line, offensive axis/objective or formation allocation along a front yet.
- No enemy attack order, hostile occupation, battle resolution, supply, entrenchment state, city/population, policies, economy, production, equipment research, diplomacy or AI.
- The current command exercise is not the final playable game or final map scale. It proves only a first map-connected formation interaction.

## Work completed this session
- Objective: connect the existing infantry simulation to a visible command exercise on the geographical map.
- Files added:
  - `src/data/testMapPositions.ts` — fictional presentation anchors only.
  - `src/ui/map/infantryLayer.ts` — tiny programmatic pixel infantry, marching frames, hold sandbag cue, position interpolation and hit testing.
  - `tests/infantryLayer.test.ts` — map-anchor and interpolation tests.
- Files updated:
  - `src/ui/map/mapView.ts` — live simulation loop, map-marker selection, speed controls, Hold and friendly Advance orders.
  - `src/ui/renderMapScreen.ts` and `src/styles.css` — field-command controls.
  - `README.md`, `docs/TASKS.md`, `docs/TECHNICAL_DESIGN.md`, `HANDOFF.md`.
- No province geometry, historical ownership, historical deployments, or map data changed.

## Verification
- GitHub Actions Project checks run #69 passed on code head `222ae25f593b74541a7e25437edc3969a4f08f24`: https://github.com/foldedchaircmd/project-frontline/actions/runs/51358695932
- Run #69: dependency installation passed; province data regeneration/no-diff passed; `npm test` passed (11 test files / 83 tests); `npm run build` passed; `npm audit --audit-level=high` passed.
- Runs #66–#68 exposed one invalid fractional-tick test input and one TypeScript discriminated-union narrowing error in the command panel. Both were corrected; run #69 verifies the corrected head.
- No local `npm ci`, `npm test` or build was run: this session used GitHub file operations and did not modify the user's local checkout.
- No browser screenshot/manual visual inspection was available. Source-level rendering is implemented, but sprite readability, overlap and layout still require a real browser review.

## Decisions and constraints
- The user's original Project Frontline Master Prompt is the canonical specification. One small, verifiable objective per session; inspect actual code/Git state first; preserve user work; no force-push/reset; update this handoff every session.
- Product: original 1914–1945, single-player-first real-time .io-style strategy with operational warfare depth and autonomous settlements.
- Use OpenFront/Crownage/HOI4 only as high-level references. Do not copy their code, distinctive UI, maps or artwork.
- Fronts, fallback lines, offensive arrows/objectives, formation assignment and geography-aware orders should support encirclement and controlled withdrawal.
- Population, available manpower and active military are distinct. Policies/doctrine influence mobilisation, production and organisation; mass matters but must be constrained by supply, terrain, readiness and coordination.
- Towns develop autonomously; player projects/policies influence growth. Cities, civilian morale and industry affect what the country can sustain.
- Supply heavily influences operations and combat. Explain outcomes through concrete causes.
- Troop-art direction: tiny, chunky, cute/readable low-resolution pixel figures built from a small number of large pixels, with tiny sandbag clusters. States show advance, hold and defence. Do not use large detailed soldier sprites. Art remains a presentation layer driven by simulation order/status. No sprite sheet has been committed.
- Fixed ticks are independent of rendering. Player and AI use the same simulation rules.
- Historical equipment, deployment and political claims require credible sources. Do not invent historical facts.
- Multiplayer remains deferred until the single-player core works.

## Next session — do this first
1. Review the live browser result of the new command exercise at normal desktop size and a smaller window; adjust only sprite/UI issues found. Do not claim the visual treatment is final without this check.
2. Then implement the next small movement-command objective: begin a map-drawn defensive line/operational-axis preview with formation assignment. This is a planning layer only; do not allow hostile occupation or invent combat before those rules exist.
3. Acceptance criteria for the planning task: a pointer drag records a visible preview on the strategic map; the player can cancel or confirm the preview; assigning a formation is explicit; simulation orders remain separate from the canvas presentation; pan/zoom does not create accidental orders.
4. After command drawing, follow the master roadmap into supply/logistics before combat resolution. Keep the current 12-province formations and map anchors explicitly synthetic until replaced by a real playable scenario.
5. Relevant files: `src/ui/map/mapView.ts`, `src/ui/map/infantryLayer.ts`, `src/ui/renderMapScreen.ts`, `src/sim/formation.ts`, `src/data/testMapPositions.ts`, `docs/TASKS.md`, and tests.
6. Starting commands: `npm ci`, `npm test`, `npm run build`, `npm run dev`.

## Suggested prompt for the next session
Continue Project Frontline from live PR #6. Read the user's original Master Prompt and this handoff. Verify the actual branch head, PR base and newest CI. Review the browser presentation before adding features. The next code objective is only a first map-drawn defensive-front/operational-axis preview with explicit formation assignment and cancel/confirm behavior; it must not capture hostile territory or pretend combat exists. Keep simulation rules in `src/sim/`, presentation in `src/ui/`, add focused tests, verify the build, and update HANDOFF.md. Preserve PRs #4 and #5; do not merge or force-push.
