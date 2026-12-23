# HANDOFF — Project Frontline

## Session snapshot
- Date: 2026-12-23
- Agent/session: ChatGPT GitHub-connected implementation session
- Repository: `foldedchaircmd/project-frontline`
- Branch: `gameplay/simulation-clock`
- PR #6: open draft against `main`; this branch contains the simulation clock, infantry commands, multi-regiment plans, linked fallback/withdrawal planning and the first automatic road/rail supply loop. Supply implementation head `145918e924603ff54391723bf35ebabbbd477bb4` passed Actions run #51374947467; this handoff-only commit follows it.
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
- Automatic supply model on PR #6: stable friendly supply nodes (junction/depot/city/port), road/rail edges, finite stock, storage and dispatch limits, distance, travel ticks, capacity, damage and interdiction.
- Formations automatically generate personnel-scaled demand. Convoys are dispatched by deterministic route selection and move over fixed ticks; arriving cargo increases local reserves. Local allocation and restocking use player-set Low/Normal/High formation priority.
- Formation reports expose requested/delivered supply, coverage, reserve and persistent readiness. Critical shortage pauses Advance. The map draws the synthetic network and moving convoy markers; selected-unit readout shows coverage/readiness/reserve and priority.
- Current test UI still uses the 12-province synthetic theatre and fictional presentation anchors over the modern Europe atlas. Anchors are not actual province centroids, historical deployments or ownership.

### Not implemented yet
- No dated political ownership, historical deployment, or final playable map/scenario.
- Confirmed operation plans are records only. They do not execute movement, attacks, hostile occupation, combat or encirclement.
- Fallback creation does not execute a retreat or change ownership. Supply-aware retreat/route execution remains future work.
- The current logistics fixture has no source stock replenishment from production, depot construction/relocation, route repair, escort/raiding or separate fuel/ammunition classes. It is not yet connected to historical roads/rails or real map geometry.
- Combat, AI, cities/population, policies, economy/industry production, equipment research, diplomacy and save/load remain unimplemented.
- The current command exercise is not the final playable game or the final intended map scale.

## Work completed this session
- Objective: Task 5a–5c — establish automatic supply demand, deterministic road/rail convoy dispatch and delivery, readiness/movement effects, and map-level logistics presentation. Keep the wider source-production, depot construction/repair and combat interaction tasks open.
- Added `src/sim/supply.ts` with validated faction-safe nodes/edges, finite source stock, local storage, deterministic shortest-time/shortest-distance path selection, shared edge/source dispatch capacities, travel-time shipments, damage/interdiction and per-formation delivery/readiness reports.
- Added `src/data/testSupplyNetwork.ts` as a wholly synthetic 12-province road/rail fixture with city/depot/port sources. Added tests for validation, hostile-node isolation, priorities, route choice, capacity damage, convoy travel/delivery, deterministic simulation and critical-shortage movement blocking.
- Connected supply to the fixed-step map runtime. Formations request supply automatically; the UI displays route lines, moving convoy markers, supply coverage, readiness, local reserves and per-formation priority.
- Updated `src/sim/formation.ts` so a critical supply/readiness shortage pauses an Advance order. This does not yet apply penalties to Hold formations or implement combat.
- Updated the task tracker, technical design, README and handoff. No historical data, physical geography or map ownership changed.
- Earlier Task 4d-c details remain below for continuity:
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
- GitHub Actions Project checks run #51374947467 passed on supply implementation head `145918e924603ff54391723bf35ebabbbd477bb4`: https://github.com/foldedchaircmd/project-frontline/actions/runs/51374947467
- The run completed dependency installation, province-data regeneration verification (no generated diff), `npm test` (15 test files / 122 tests), `npm run build`, and `npm audit --audit-level=high` (0 vulnerabilities).
- The preceding two Task 5 runs exposed one readiness assertion expectation mismatch; the test was corrected to reflect the implemented rule (readiness falls for two undelivered ticks, then recovers one point on the first fully supplied tick). The final run above passed.
- No browser screenshot/manual visual inspection was available in this GitHub-connected session. Existing operation UI and the new supply overlay/readouts still require a real-browser review.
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
1. Review the live browser at desktop and smaller window sizes: convoy marker interpolation, route-line legibility, selected-unit supply readouts and priority selector, alongside the existing operation controls.
2. Continue Task 5: connect city/industry output to stock replenishment; add player-directed depot construction/relocation and route repair/upgrade; make vulnerable supply routes interact with enemy interdiction and security.
3. Extend the supply model to fuel/ammunition and additional unit types, then make fallback execution and retreats use real route availability, reserve and readiness.
4. Keep the current theatre, map anchors and supply network explicitly synthetic. Preserve PRs #4 and #5; do not merge or force-push.

## Suggested prompt for the next session
Continue Project Frontline from live PR #6. Verify branch head, PR state and newest CI. Review the new linked fallback-line and withdrawal-path implementation, then move into Task 5: a deterministic supply network over roads/rail from depots, cities and ports, with capacity, distance, damage and interdiction. Connect delivered supply to formation readiness and movement before combat. Keep PRs #4 and #5 untouched; do not merge or force-push.
