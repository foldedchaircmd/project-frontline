# HANDOFF — Project Frontline

## Session snapshot
- Date: 2026-12-23
- Agent/session: ChatGPT GitHub-connected implementation session
- Repository: `foldedchaircmd/project-frontline`
- Branch: `gameplay/simulation-clock`
- PR #6: open draft against `main`; this branch contains the simulation clock, infantry commands and multi-formation operational plans. Code head `839e6d70c9c0bcfe3118dfd7ea473d145848cb18` passed Actions run #84; this handoff-only update follows it.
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
- A regiment cannot be attached to multiple confirmed plans. Individual detach removes just that regiment; removing the final assignment removes the now-empty plan.
- Offensive axes end at the first hostile sector. Supporting formations may be assigned to friendly approach sectors, never the hostile endpoint.
- Current test UI still uses the 12-province synthetic theatre and fictional presentation anchors over the modern Europe atlas. Anchors are not actual province centroids, historical deployments or ownership.

### Not implemented yet
- No dated political ownership, historical deployment, or final playable map/scenario.
- Confirmed operation plans are records only. They do not execute movement, attacks, hostile occupation, combat or encirclement.
- Assigned formations must already occupy their route sectors; no automatic concentration, redistribution or reassignment.
- Fallback lines, withdrawal links, supply, combat, AI, cities/population, policies, economy, production, equipment research, diplomacy and save/load remain unimplemented.
- The current command exercise is not the final playable game or the final intended map scale.

## Work completed this session
- Objective: multi-regiment defensive-front/offensive-axis assignment and distribution across occupied route sectors.
- Updated `src/sim/operationPlan.ts` with explicit formation-to-sector records, deterministic route-order assignment, same-faction validation, unique sector allocation, cross-plan exclusivity, and individual detachment.
- Added a second Western synthetic regiment to demonstrate assigning two formations to one route; the Eastern synthetic formation remains separate.
- Updated `src/ui/map/mapView.ts` to display eligible formations along the route, attach checked regiments to the draft, store assignments on confirmation and detach individual regiments from confirmed plans.
- Updated `src/ui/renderMapScreen.ts` and `src/styles.css` with a three-unit roster, route assignment controls and per-regiment removal controls.
- Added tests for multi-formation defensive lines and offensive axes, deterministic sector order, mixed-faction rejection, off-route units, duplicate-sector rejection, active-plan exclusivity, individual detachment and removal of empty plans.
- Updated README, technical design and task tracker. No geography, historical ownership or historical deployment data changed.

## Verification
- GitHub Actions Project checks run #84 passed on code head `839e6d70c9c0bcfe3118dfd7ea473d145848cb18`: https://github.com/foldedchaircmd/project-frontline/actions/runs/51364044452
- Run #84 verified dependency installation, province-data regeneration/no-diff (1,357 features), `npm test` (13 test files / 98 tests), `npm run build`, and `npm audit --audit-level=high` (0 vulnerabilities).
- The preceding run #83 exposed one outdated fixed-roster movement assertion after the third synthetic fixture was added. The assertion was updated to include the second Western formation; run #84 then passed.
- No browser screenshot/manual visual inspection was available in this GitHub-connected session. Domain validation is covered by tests, but drag interaction and responsive assignment panel still require a real-browser review.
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
1. Visually review the live browser at desktop and smaller window sizes: plan drag initiation, checkbox assignment flow, individual detachment controls, confirmed-plan visibility, and pan/zoom after cancel/confirm.
2. Complete Task 4d-c: add fallback-line planning and links from a main defensive line to a fallback/withdrawal route, with explicit reassignment rules.
3. Do not move formations automatically into a planned sector yet. Assigned formations must already occupy their friendly route sectors; order execution needs supply-aware pathing.
4. Then follow the master roadmap into supply/logistics before combat resolution. Model a real network from depots/cities/ports over roads and rail, with capacity, distance, damage and interdiction effects on readiness and movement.
5. Keep the current theatre and its map anchors explicitly synthetic. Preserve PRs #4 and #5; do not merge or force-push.

## Suggested prompt for the next session
Continue Project Frontline from live PR #6. Verify the branch head and newest CI, review the multi-regiment assignment flow in a browser, then complete Task 4d-c fallback lines and reassignment/withdrawal links. Keep plan rules in `src/sim/operationPlan.ts`, presentation in `src/ui/map/operationLayer.ts`, add focused tests, run all checks and update HANDOFF.md. After operational lines and fallbacks, move into supply/logistics before combat. Preserve PRs #4 and #5; do not merge or force-push.
