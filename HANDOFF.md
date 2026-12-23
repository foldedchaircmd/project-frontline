# HANDOFF — Project Frontline

## Session snapshot
- Date: 2026-12-23
- Agent/session: ChatGPT GitHub-connected implementation session
- Repository: `foldedchaircmd/project-frontline`
- Branch: `gameplay/simulation-clock`
- PR #6: open draft against `main`; this branch contains the simulation clock, infantry commands, multi-regiment plans and linked fallback/withdrawal planning. Code head `1e7fdb385144734160e370e6d7384fe1ccf84d31` passed Actions run #86; this handoff-only update follows it.
- PR #4: open draft against `main`, faction/scenario data contract; not merged (head `932e2e5a0d89aec0cdafe2c78f46ac4a4ac52134`).
- PR #5: open draft against `gameplay/faction-scenario-foundation`, historical decision/source documentation; not merged (head `1fb3967e7da2ac5cdc777b6549e2d70b6b89f092`).
- PR #6 remains based directly on `main` at `243bb7bb84ad0950b63ee12ec34470aabc7ba1de`; it is intentionally separate from PRs #4 and #5. Do not merge or overwrite them.
- Working tree: GitHub Git Data API only; the user's local checkout was not inspected or changed.

## Current project state

### Implemented and confirmed on main
- Vite + TypeScript browser application using a Canvas 2D renderer.
- Pan/zoom physical map of western and central Europe.
- Natural Earth 1:10m physical geography and modern Admin-1 province outlines.
- Province ownership helper functions and a 12-province synthetic test theatre.
- The 12-province theatre is fixture data, not a playable or historical scenario.

### Added on PR #6 branch
- Fixed-step clock, pause and 1×/2×/4× controls, versioned world state and deterministic runner.
- Infantry formation model with stable IDs, faction, position, personnel, organisation, Hold and adjacent friendly-territory Advance orders.
- Three synthetic demonstration formations: two Western and one Eastern. They are not historical forces.
- Tiny chunky pixel infantry with a short marching cycle and small holding sandbag cue. The art is presentation only; it does not implement entrenchment.
- Formation selection from map markers and command strip; live unit readout and clock controls.
- Drag-drawn defensive lines and offensive axes with legal adjacent-province snapping, preview, confirm and cancel.
- Multi-formation operation assignments. Each assigned regiment must belong to the same faction, currently occupy a friendly sector on the drawn route, and be the sole assigned regiment in that sector. Assignments sort by route position for deterministic display.
- A regiment cannot be attached to multiple main operations. Individual detachment updates the plan and its roster.
- Offensive axes end at the first hostile sector. Supporting formations may be assigned to friendly approach sectors, never the hostile endpoint.
- Fallback lines linked to one confirmed defensive front. Each selected regiment must still be stationary (Hold, no movement progress) in its recorded main-front sector.
- Each fallback regiment receives a distinct reachable rear sector and a shortest reciprocal friendly-territory withdrawal path. Equal-length path choices use lexical neighbour order; deterministic matching prevents two regiments sharing a fallback sector.
- A fallback is a contingency plan, not a second main-front assignment. Removing a regiment from the main line also removes its linked withdrawal path; cancelling the main line removes its fallback plan. Removing a fallback link alone leaves the main-line assignment intact.
- Fallback plan and per-regiment paths render as a dotted line layer. Confirming a fallback does not move or retreat a formation.
- Current test UI still uses the 12-province synthetic theatre and fictional presentation anchors over the modern Europe atlas. Anchors are not actual province centroids, historical deployments or ownership.

### Not implemented yet
- No dated political ownership, historical deployment, or final playable map/scenario.
- Confirmed operation plans are records only. They do not execute movement, attacks, hostile occupation, combat or encirclement.
- Fallback creation does not execute a retreat, change ownership or account for supply. Automatic movement and reassignment remain out of scope until command execution and logistics are implemented.
- Supply, combat, AI, cities/population, policies, economy, production, equipment research, diplomacy and save/load remain unimplemented.
- The current command exercise is not the final playable game or the final intended map scale.

## Work completed this session
- Objective: Task 4d-c — fallback-line planning linked to an existing defensive front, with explicit per-regiment withdrawal paths and consistent reassignment/removal rules.
- Updated `src/sim/operationPlan.ts`:
  - Adds `fallback-line` plans linked to one existing defensive front.
  - Requires selected regiments to remain stationary on their assigned source sectors.
  - Validates a contiguous route of friendly-held reciprocal provinces.
  - Calculates shortest friendly withdrawal paths with deterministic neighbour tie-breaking.
  - Uses deterministic unique-sector matching for the rear line.
  - Preserves the main-front assignment until a later execution order.
  - Cascades removal of the corresponding fallback link when a regiment leaves the main front; cancelling a front removes its fallback.
- Updated `src/ui/map/mapView.ts`, `src/ui/renderMapScreen.ts`, `src/ui/map/operationLayer.ts` and `src/styles.css` with fallback selection, parent-front selection, regiment checkboxes, dotted line/withdrawal rendering and per-link removal.
- Added tests for fallback-link creation, friendly-route constraints, shortest paths, stationary-source validation, unique rear sectors, parent-plan rules, cascading removal and cancellation. Added a map snapping test for fallback routes.
- Updated README, technical design and task tracker. No geography, historical ownership or historical deployment data changed.

## Verification
- GitHub Actions Project checks run #86 passed on code head `1e7fdb385144734160e370e6d7384fe1ccf84d31`: https://github.com/foldedchaircmd/project-frontline/actions/runs/51367688340
- Run #86 verified dependency installation, province-data regeneration/no-diff (1,357 features), `npm test` (13 test files / 109 tests), `npm run build`, and `npm audit --audit-level=high` (0 vulnerabilities).
- No browser screenshot/manual visual inspection was available in this GitHub-connected session. The drawing, parent selector, responsive assignment panel and line visibility still require a real-browser review.
- No local `npm ci`, `npm test` or build was run: the user's local checkout was not touched.

## Decisions and constraints
- The user's original Project Frontline Master Prompt is the canonical specification. One small, verifiable objective per session; inspect actual code/Git state first; preserve user work; no force-push/reset; update this handoff every session.
- Product: original 1914–1945, single-player-first real-time .io-style strategy with operational warfare depth and autonomous settlements.
- Use OpenFront/Crownage/HOI4 only as high-level references. Do not copy their code, distinctive UI, maps or artwork.
- Fronts, fallback lines, offensive arrows/objectives, formation assignment and geography-aware orders should support encirclement and controlled withdrawal.
- Population, available manpower and active military are distinct. Policies/doctrine influence mobilisation, production and organisation; mass matters but must be constrained by supply, terrain, readiness and coordination.
- Towns develop autonomously; player projects/policies influence growth. Cities, civilian morale and industry affect what the country can sustain.
- Supply heavily influences operations and combat. Explain outcomes through concrete causes.
- Troop-art direction: tiny, chunky, cute/readable low-resolution pixel figures built from a small number of large pixels, with tiny sandbag clusters. States show advance, hold and defence. Do not use large detailed soldier sprites. Art remains a presentation layer driven by simulation order/status.
- Fixed ticks are independent of rendering. Player and AI use the same simulation rules.
- Historical equipment, deployment and political claims require credible sources. Do not invent historical facts.
- Multiplayer remains deferred until the single-player core works.

## Next session — do this first
1. Visually review the live browser at desktop and smaller window sizes: defensive-line and axis drawing, fallback parent selection, withdrawal-link allocation, dotted path rendering, per-link removal and pan/zoom.
2. Move to Task 5 — supply and logistics. Design a deterministic supply network from depots, cities and ports over roads and rail; model source stock, throughput/capacity, travel distance, damage and interdiction, and expose actual delivered supply to formations.
3. Connect supply to readiness and movement before implementing combat resolution. Do not make fallback confirmation itself execute retreat; a later command-execution task should consider supply, organisation and route legality.
4. Keep the current theatre and its map anchors explicitly synthetic. Preserve PRs #4 and #5; do not merge or force-push.

## Suggested prompt for the next session
Continue Project Frontline from live PR #6. Verify branch head, PR state and newest CI. Review the new linked fallback-line and withdrawal-path implementation, then move into Task 5: a deterministic supply network over roads/rail from depots, cities and ports, with capacity, distance, damage and interdiction. Connect delivered supply to formation readiness and movement before combat. Keep PRs #4 and #5 untouched; do not merge or force-push.
