# HANDOFF — Project Frontline

## Session snapshot
- Date: 2026-12-23
- Agent/session: ChatGPT GitHub-connected implementation session
- Repository: `foldedchaircmd/project-frontline`
- Branch: `gameplay/simulation-clock`
- PR #6: open draft against `main`; this branch contains the simulation clock, infantry commands, multi-regiment plans, linked fallback/withdrawal planning, city production/depot works and three distinct supply classes. Latest code head `a96707574c7ec9bac43fa73daa257ad1e342930d` passed Actions run #51383207547.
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
- City supply sources replenish stock each tick up to capacity; city industry also accumulates faction engineering points. Forward depots can be restocked by convoys, and forward cargo can be dispatched onward.
- Player logistics actions: build a forward depot (five points), relocate one (three points; leaves a junction at the old site and preserves connected routes), or repair up to 25 percentage points of structural route damage (two points). Relocation is blocked while a convoy uses that depot. Interdiction is not repaired.
- New `src/sim/supplyClasses.ts`: separate food, ammunition and fuel stockpiles at each supply node; class-specific city production, depot reserve targets, shipments and delivery reports.
- Infantry, motorized, armour and artillery demand profiles are explicit. The current playable test formations remain infantry. Food and required fuel govern movement coverage; food affects readiness; ammunition coverage is captured for later combat effects.
- General-store and commodity convoys share route capacity. Commodity shipments receive distinct map marker colours and selected-formation food/ammunition/fuel readouts.
- Current test UI still uses the 12-province synthetic theatre and fictional presentation anchors over the modern Europe atlas. Anchors are not actual province centroids, historical deployments or ownership. The supply fixture has 11 infrastructure nodes; one rear province (`p10`) is intentionally left unoccupied and can be used to build a forward depot.

### Not implemented yet
- No dated political ownership, historical deployment, or final playable map/scenario.
- Confirmed operation plans are records only. They do not execute movement, attacks, hostile occupation, combat or encirclement.
- Fallback creation does not execute a retreat or change ownership. Supply-aware retreat/route execution remains future work.
- City/industry output and engineering points remain fixed-tick abstractions; no detailed industrial economy, production buildings, construction queue, civilian workforce, depot vulnerability or historical road/rail network is implemented.
- There is no convoy escort/raiding, active route security or shipment losses. Supply-aware fallback execution remains future work. Test roads, route geometry, capacities, demand coefficients and production rates remain synthetic.
- Combat, AI, cities/population, policies, economy/industry production, equipment research, diplomacy and save/load remain unimplemented.
- The current command exercise is not the final playable game or the final intended map scale.

## Work completed this session
- Objective: Task 5e-a — separate food, ammunition and fuel into independent stores, demand profiles, convoys and delivery effects; share transport capacity with the general-store system.
- Extended `src/sim/supply.ts` with city source stock production, industrial engineering-point generation, automatic depot restock targets, cargo delivery into forward depot source stock, legal depot-site discovery, depot construction/relocation and paid route repair.
- Relocation preserves the former site's incident road/rail connections by leaving a junction behind, and it is blocked while convoys still reference the depot.
- Updated `src/ui/map/mapView.ts`, `src/ui/renderMapScreen.ts` and `src/styles.css` with engineering-point readout, forward-depot construction, depot relocation and damaged-route repair controls.
- Added tests for city production caps, engineering accumulation, connected-site eligibility, depot construction/relocation, active-convoy relocation safety, repair/interdiction separation and multi-stage depot resupply.
- Updated README, task tracker, technical design and handoff. No physical geography, historical deployment or ownership data changed.
- Original Task 5a–5c work remains in the branch:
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
- GitHub Actions Project checks run #51383207547 passed on Task 5e-a code head `a96707574c7ec9bac43fa73daa257ad1e342930d`: https://github.com/foldedchaircmd/project-frontline/actions/runs/51383207547
- The run completed dependency installation, province-data regeneration verification (no generated diff), `npm test` (16 test files / 143 tests), `npm run build` and `npm audit --audit-level=high` (0 vulnerabilities).
- Earlier Task 5e-a runs corrected the expected multi-leg convoy travel time and a readonly inventory mutation. The final run above passed.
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
1. Review the live browser at desktop and smaller window sizes: separate food/ammunition/fuel convoy markers, selected-unit class coverage, engineering works controls and existing operation controls.
2. Continue Task 5e-b: add convoy escort and route security; introduce enemy interdiction/raids with deterministic shipment losses and clear operational feedback.
3. Then implement Task 5e-c: execute linked fallback paths as supply-aware retreat orders that validate route legality, local stock, food and required fuel, and formation readiness.
4. Keep the current theatre, map anchors and supply network explicitly synthetic. Preserve PRs #4 and #5; do not merge or force-push.

## Suggested prompt for the next session
Continue Project Frontline from live PR #6. Verify the branch head, PR state and newest CI. Task 5e-a now has independent food, ammunition and fuel inventories, class-specific demand and shared road/rail capacity. Next add convoy escort/route security and deterministic enemy raids, then execute fallback retreats using real route availability, class reserves and readiness. Keep PRs #4 and #5 untouched; do not merge or force-push.
