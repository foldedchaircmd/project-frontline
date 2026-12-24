# HANDOFF — Project Frontline

## Latest: Phase 1 real geography (2026-12-24)

The command exercise now uses a 12-province Low Countries / western Germany theatre derived from the repository's Natural Earth Admin-1 geometry. Adjacency is derived from shared border segments; map anchors, route paths, ownership tint, country borders, a control-derived frontline, province labels and hub labels are rendered from the same province set. Formation and convoy movement use province-pair march paths. Ownership is invented exercise data; boundaries are modern, not a historical 1940 scenario. France is not yet included.

Claude reports local verification: 21 test files / 192 tests, production build and province-data regeneration without a diff passed. GitHub Actions run #51503887210 passed on follow-up commit `528c55fb20fbacfd4680fcf0c4cbe673d868ff03`: 21 test files / 192 tests passed, province-data regeneration produced no diff, the production build passed and the dependency audit found 0 vulnerabilities. Owner browser review remains pending. Headless loading was checked, but no manual browser play test was performed.

Known incomplete work: idle-army starvation is not fixed (the early headless observation was 66% food and 0% ammunition by tick 7); the supply pipeline still needs a full production-to-consumption trace. `stepWorld` remains inside `src/ui/map/mapView.ts`.

---

## Session snapshot
- Date: 2026-12-24
- Agent/session: ChatGPT GitHub-connected implementation session
- Repository: `foldedchaircmd/project-frontline`
- Branch: `gameplay/simulation-clock`
- PR #6: open draft against `main`; artillery-support implementation commit `6a911f7e2d089a655dff0624674158b2821a55c6` passed Actions run #51401259132 (19 test files / 182 tests, province-data check, production build, dependency audit with 0 vulnerabilities). A later handoff-only commit updates this file.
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
- Four synthetic demonstration formations: two Western infantry, one Western field-artillery battery and one Eastern infantry. They are not historical forces.
- Tiny chunky pixel infantry with a short marching cycle and small holding sandbag cue. The art is presentation only; it does not implement entrenchment.
- Formation selection from map markers and command strip; live unit readout and clock controls.
- Drag-drawn defensive lines and offensive axes with legal adjacent-province snapping, preview, confirm and cancel.
- Multi-formation operation assignments. Each assigned regiment must belong to the same faction, currently occupy a friendly sector on the drawn route, and be the sole assigned regiment in that sector. Assignments sort by route position for deterministic display.
- A regiment cannot be attached to multiple main operations. Individual detachment updates the plan and its roster.
- Offensive axes end at the first hostile sector. Supporting formations may be assigned to friendly approach sectors, never the hostile endpoint.
- Fallback lines linked to one confirmed defensive front. Each selected regiment must still be stationary (Hold, no movement progress) in its recorded main-front sector.
- Each fallback regiment receives a distinct reachable rear sector and a shortest reciprocal friendly-territory withdrawal path. Equal-length path choices use lexical neighbour order; deterministic matching prevents two regiments sharing a fallback sector.
- A fallback is a contingency plan, not a second main-front assignment. Removing a regiment from the main line also removes its linked withdrawal path; cancelling the main line removes its fallback plan. Removing a fallback link alone leaves the main-line assignment intact.
- Fallback plan and per-regiment paths render as a dotted line layer. Executing a fallback validates all linked regiments atomically, releases them from the defensive front and issues fixed-tick retreat orders along their precomputed routes.
- Automatic supply model on PR #6: stable friendly supply nodes (junction/depot/city/port), road/rail edges, finite stock, storage and dispatch limits, distance, travel ticks, capacity, damage and interdiction.
- Formations automatically generate personnel-scaled demand. Convoys are dispatched by deterministic route selection and move over fixed ticks; arriving cargo increases local reserves. Local allocation and restocking use player-set Low/Normal/High formation priority.
- Formation reports expose requested/delivered supply, coverage, reserve and persistent readiness. Critical shortage pauses Advance. The map draws the synthetic network and moving convoy markers; selected-unit readout shows coverage/readiness/reserve and priority.
- City supply sources replenish stock each tick up to capacity; city industry also accumulates faction engineering points. Forward depots can be restocked by convoys, and forward cargo can be dispatched onward.
- Player logistics actions: build a forward depot (five points), relocate one (three points; leaves a junction at the old site and preserves connected routes), or repair up to 25 percentage points of structural route damage (two points). Relocation is blocked while a convoy uses that depot. Interdiction is not repaired.
- New `src/sim/supplyClasses.ts`: separate food, ammunition and fuel stockpiles at each supply node; class-specific city production, depot reserve targets, shipments and delivery reports.
- Infantry, motorized, armour and artillery demand profiles are explicit. The current playable test formations remain infantry. Food and required fuel govern movement coverage; food affects readiness; ammunition coverage is captured for later combat effects.
- General-store and commodity convoys share route capacity. Commodity shipments receive distinct map marker colours and selected-formation food/ammunition/fuel readouts.
- Route escort/security is set independently on each friendly road/rail link (0–100%). It reduces deterministic raid risk but never restores route throughput lost to interdiction.
- Retreat orders store their linked fallback ID, complete province path and current path index; each adjacent province transfer takes four fixed ticks. They pause when normal supply/readiness gates fail or the next province is no longer friendly/adjacent. Arrival at the assigned rear sector returns the regiment to Hold.
- Convoy raids use a stable shipment/edge/tick hash. A successful raid removes 25% of remaining cargo (rounded up); surviving cargo continues to destination. General and food/ammunition/fuel incidents are logged with tick, route, cargo and units lost.
- Logistics UI exposes route security selection, security strength, displayed raid risk and latest cargo-loss incident; the map marks secured routes distinctly.
- Attack orders target an adjacent hostile-held province, remain in place and accumulate four fixed preparation ticks.
- `src/sim/combat.ts` resolves deterministic battles using personnel, organisation, supply readiness, food/ammunition coverage and target terrain. It applies personnel casualties and organisation losses to participants and records bounded after-action reports with explanatory causes.
- The map has an assault target selector and displays the current preparation status; the after-action panel reports the latest engagement for the selected participant.
- Current test UI still uses the 12-province synthetic theatre and fictional presentation anchors over the modern Europe atlas. Anchors are not actual province centroids, historical deployments or ownership. The supply fixture has 11 infrastructure nodes; one rear province (`p10`) is intentionally left unoccupied and can be used to build a forward depot.

### Not implemented yet
- No dated political ownership, historical deployment, or final playable map/scenario.
- Confirmed operation plans are records only. They do not execute movement, attacks, hostile occupation, combat or encirclement.
- Fallback execution now issues retreat orders and releases assignments from the defensive front. It does not resolve rearguard combat, hostile crossings or ownership changes; retreats pause at intermediate sectors that lack supply access.
- City/industry output and engineering points remain fixed-tick abstractions; no detailed industrial economy, production buildings, construction queue, civilian workforce, depot vulnerability or historical road/rail network is implemented.
- Route security is an abstract edge allocation, not physical escort formations; it has no manpower, vehicle or fuel cost. Enemy AI does not yet create interdiction or raids dynamically. Retreat combat/rearguard actions and supply provision in empty intermediate provinces remain unimplemented. Test roads, route geometry, capacities, demand coefficients and production rates remain synthetic.
- First deterministic combat, frontage and entrenchment, and after-action feedback are implemented. Province control is a mutable simulation overlay separate from immutable geography; only a completed explicit occupation order transfers control.
- Combat remains an abstract first-pass model. Terrain frontage, entrenchment and supply-gated field-artillery support are implemented. Reserve assignment state exists for defensive lines (6c-b-b-a); reserve controls, deployment and rotation, broader combined-arms coordination, flanking, encirclement, battle-triggered retreats/rearguards and enemy operational decisions remain unimplemented.
- AI, cities/population, policies, economy/industry production, equipment research, diplomacy and save/load remain unimplemented.
- The current command exercise is not the final playable game or the final intended map scale.

## Work completed this session
- Objective: Task 6c-a — limit simultaneous fighting by terrain frontage and let supplied formations dig in while holding.
- Added terrain frontage capacities (plains 1,200; forest 800; hills 700; mountains 650; marsh 550; urban 650), deterministic proportional allocation with stable ID tie-breaking, and after-action fields for engaged personnel/frontage.
- Casualties and ammunition expenditure now use engaged personnel only; troops beyond sector frontage remain uncommitted rather than adding unbounded combat power.
- Added optional formation entrenchment, which accumulates by two percentage points per fixed tick while holding with adequate supply coverage/readiness, caps at 100%, and clears when an advance, attack or retreat order is issued.
- Entrenchment adds up to 30% defender combat power and is ignored for attackers. The map shows the selected formation's dig-in percentage and after-action frontage/defender-entrenchment figures.
- Added tests for entrenchment supply gates, clearing on movement, mountain frontage, proportionally allocated multi-formation frontage, engaged-only ammunition expenditure and no attacker entrenchment bonus.
- GitHub Actions passed 19 test files / 181 tests, province-data regeneration (no diff), production build and dependency audit (0 vulnerabilities). No historical data or province ownership changed.
- Earlier Task 6b occupation and Task 6a combat work remain below for continuity.
- Objective: Task 6b — introduce an explicit supply-gated occupation phase and mutable province controller overlay without mutating geographic data.
- Added `src/sim/occupation.ts` with a separate controller map, current-controller Theatre view, explicit occupation orders, progress records and bounded completion/cancellation events.
- Occupation can only begin after a matching unopposed battle report with no living defenders. The occupying formation must still be alive, stationary and holding adjacent to the cleared sector, with adequate general/class supply coverage, readiness and local food/fuel reserve.
- Occupation takes four fixed ticks. It pauses during supply/readiness shortfalls or while a convoy is routed through the target node, and cancels if the formation leaves, receives another order, dies, the target becomes invalid or defenders return.
- Control transfers only after the fourth tick. The occupier then enters the province and holds. Captured general/commodity supply stocks and nodes transfer to the new faction; captured city production and engineering output stop until a later recovery system.
- Integrated controller state into the fixed-tick world reducer and map controls. The player can explicitly begin occupation and see progress/result. Current ownership view is used for movement/attack legality, operational planning, fallback execution and depot-site eligibility; the original geographic Theatre remains immutable.
- Updated combat attrition to guarantee at least one casualty for positive loss percentages while a formation has personnel, avoiding a permanent one-person defender remnant.
- Added tests for immutable geography, eligibility after an unopposed report, living-defender rejection, supply/readiness requirements, four-tick transfer, paused/resumed orders, captured supply/commodity stock and city-output shutdown, plus last-defender attrition.
- GitHub Actions passed 19 test files / 175 tests, province-data regeneration (no diff), production build and dependency audit (0 vulnerabilities). No historical ownership or geography data was modified.
- Earlier Task 6a combat implementation remains below for continuity.
- Objective: Task 6a — add deterministic first-pass combat, casualties and after-action feedback without silently changing province control.
- Added `src/sim/combat.ts`: deterministic engagement calculation using personnel, organisation, supply readiness, separate food and ammunition coverage, preparation, defender holding posture and target terrain. It records participant casualties/organisation loss, ammunition expenditure, effective powers, outcome and explanatory causes.
- Power uses synthetic balancing coefficients; preparation adds 2.5% per fixed tick up to 10%, and a fully holding defending group receives a 10% posture bonus. Terrain defence factors remain explicit balance values.
- Each participant expends up to `ceil(personnel / 150)` ammunition units per battle, limited by local ammunition stock. The commodity stock and report reserve are updated; unopposed engagements expend none.
- Added attack preparation as a formation order. The player can target an adjacent hostile-held sector; attackers remain in place and prepare for four fixed ticks before `stepCombat` resolves the engagement.
- Connected the combat reducer to the fixed-tick world state; results apply personnel and organisation losses and return attackers to Hold. Recent after-action reports are retained in bounded history. Province ownership is still unchanged after an engagement.
- Updated the map after-action readout to include ammunition expenditure alongside losses and causes. The assault selector, preparation status and after-action panel are in place.
- Tests cover separate food/ammunition effects, terrain and posture modifiers, preparation, deterministic outcomes, unopposed actions, local ammunition expenditure, attack legality, casualty/org application and UI rendering.
- GitHub Actions passed 18 test files / 166 tests, production build, province-data regeneration and dependency audit (0 vulnerabilities). No province ownership or historical data changed.
- Earlier Task 5e-c work remains below for continuity:
- Objective: Task 5e-c — execute preplanned fallback withdrawals against current route legality, supply reserves and readiness.
- Added a validated `retreat` formation order that stores the fallback ID, ordered route and current route index; each sector takes four fixed ticks and the final arrival returns to Hold.
- Added `src/sim/retreat.ts` with all-or-nothing fallback execution. It validates every linked regiment, original front sector, friendly reciprocal route, local food/fuel stock and supply coverage/readiness before issuing any retreat.
- Successful execution releases each regiment from its main defensive-front assignment and removes the linked contingency when its last assignments have been released.
- Connected the operation list's `Execute withdrawal` control; formation readouts and pixel markers show the withdrawal leg and moving state.
- Added tests for atomic order issuance, main-front release, fixed-tick route travel, rear-sector arrival, supply/readiness pauses, insufficient food, low readiness, invalidated routes and moved regiments.
- GitHub Actions passed 17 test files / 158 tests, production build, province-data regeneration and dependency audit (0 vulnerabilities). No geography or historical scenario data changed.
- Earlier Task 5e-a and 5e-b work remains below for continuity:
- Objective: Task 5e-b — add route escort/security and deterministic convoy raiding for general and class-specific cargo.
- Updated `src/sim/supply.ts` with per-edge security, raid-risk calculation, deterministic shipment/edge/tick rolls, active-leg lookup and bounded cargo loss. General convoys record raid events and deliver only surviving cargo.
- Updated `src/sim/supplyClasses.ts` so food, ammunition and fuel shipments use the same raid calculation and event format; cargo losses are applied before delivery.
- Updated `src/ui/map/mapView.ts`, `src/ui/map/supplyLayer.ts`, `src/ui/renderMapScreen.ts` and `src/styles.css` with per-route 0–100% escort/security controls, raid-risk labels, secured-route rendering and latest incident feedback.
- Tests cover risk reduction, unchanged interdiction throughput, stable deterministic rolls, general and commodity cargo losses, full escort protection and the UI controls.
- GitHub Actions passed 16 test files / 150 tests, production build, province-data regeneration and dependency audit (0 vulnerabilities). No historical or map geography data changed.
- Earlier Task 5e-a work remains below for continuity:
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
- GitHub Actions Project checks run #51397158246 passed on frontage/entrenchment implementation head `1515a324a1fd1bcb9acda5b8364ee3f9639c5583`: https://github.com/foldedchaircmd/project-frontline/actions/runs/51397158246
- The run completed dependency installation, province-data regeneration verification (no generated diff), `npm test` (19 test files / 181 tests), `npm run build` and `npm audit --audit-level=high` (0 vulnerabilities).
- An earlier frontage test exposed a balance interaction where mountain frontage erased the terrain defence advantage; mountain capacity was adjusted before the successful run above.
- Task 5e-c implementation verification remains recorded below.
- Documentation/handoff commit `0277c834a5241c4cb4e70de1bb10e7abcf417168` also passed run #51388232308: 17 test files / 158 tests, production build, province-data regeneration check and dependency audit (0 vulnerabilities): https://github.com/foldedchaircmd/project-frontline/actions/runs/51388232308
- The run completed dependency installation, province-data regeneration verification (no generated diff), `npm test` (17 test files / 158 tests), `npm run build` and `npm audit --audit-level=high` (0 vulnerabilities).
- The first retreat CI run caught a missing renderer-test import; it was corrected before the successful run above.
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
1. Review the live browser at desktop and smaller window sizes: selected-unit entrenchment readout, terrain frontage and after-action report, battle/occupation controls, retreat execution and logistics panel.
2. Continue with Task 6c-b-b-b (reserve controls, see the latest addendum). Keep occupation as a separate phase.
3. Continue with flanking/encirclement and supply-aware rearguard behaviour; define surrender/prisoner, garrison and occupation recovery rules before larger historical scenarios.
4. Keep the current theatre, map anchors and supply network explicitly synthetic. Preserve PRs #4 and #5; do not merge or force-push.

## Suggested prompt for the next session
Continue Project Frontline from live PR #6. Verify the branch head, PR state and newest CI. Task 6a has deterministic battles; Task 6b has explicit supply-gated occupation separate from immutable geography; Task 6c-a now has terrain-dependent frontage and supplied entrenchment. Continue with artillery, reserves and combined arms, then flanking/encirclement and supply-aware rearguard. Keep PRs #4 and #5 untouched; do not merge or force-push.

## Latest session addendum — Task 6c-b-a

- Date: 2026-12-24
- Objective: add a real field-artillery support formation and connect it to prepared combat without expanding this session into reserves or the complete combined-arms model.
- Added a distinct `artillery` formation type that uses fixed-tick province movement and existing supply systems. Artillery can hold and reposition through friendly territory but cannot issue a direct assault order.
- Added a synthetic Western field-artillery battery to the map exercise. It has a compact native-pixel gun silhouette and an ART strength marker; infantry sprites remain small chunky soldiers.
- Holding artillery in a friendly province adjacent to an attack target can support the attack. Defensive artillery can support from the defended province or an adjacent friendly province. Moving, retreating or attacking batteries cannot support, and a battery can fire in at most one battle per simulation tick.
- Support requires 50% overall supply readiness, 50% ammunition coverage and a local ammunition reserve. Each battery expends two ammunition units per 100 personnel (rounded up). Support power is deterministic and capped at 25% of its side's direct-line power. Artillery does not consume infantry frontage or take direct infantry casualties in this first pass.
- The after-action report records battery IDs, support power and artillery ammunition expenditure; shells are deducted from the battery's local commodity stock.
- All balance values are synthetic. No historical ownership or geography was changed.
- Verification: Actions run #51401259132 passed on implementation head `6a911f7e2d089a655dff0624674158b2821a55c6`: 19 test files / 182 tests passed; province-data regeneration produced no diff; `npm run build` passed (TypeScript and Vite); dependency audit found 0 vulnerabilities.
- The first CI run identified an outdated expected battle result after artillery support shifted the outcome; that assertion was corrected. The next build identified a hand-authored occupation report fixture missing the new optional artillery fields; the fixture was updated. The final full workflow passed.
- Not performed: browser-based manual/visual review. The map marker and panel changes are covered by tests, but visual readability at normal window sizes remains to be checked in a browser.
- Latest code task completed: 6c-b-b-a. Next: 6c-b-b-b reserve controls, then deployment and rotation.

## Latest session addendum — Task 6c-b-b-a

- Date: 2026-12-24
- Base: `f6c8305caecf920648a1767f680fba531826c533` on `gameplay/simulation-clock` (PR #6, open draft; CI run #51401469316 passed on that head).
- Implemented: infantry reserve assignment and release on defensive lines (`src/sim/reserve.ts`, `src/sim/operationPlan.ts`, `tests/reserve.test.ts`). Rules are in `docs/TECHNICAL_DESIGN.md`.
- Verified locally on Node 22.24.0: 20 test files / 189 tests pass (baseline 19 / 182), `npm run build` passes, province data regenerates without a diff, `npm audit --audit-level=high` reports 0 vulnerabilities.
- Published to PR #6 in commit `3c13fba2f1e3a56b5e348de1003f6dcc747626ed`. GitHub Actions run #51496070704 passed: 20 test files / 189 tests, province-data regeneration (no diff), production build and dependency audit (0 vulnerabilities). No browser check.
- Limits: no UI, so reserves cannot be created in the browser. No movement, commitment, rotation or reserve-specific supply cost. Orders issued to a reserve do not release it.
- Next single objective: 6c-b-b-b. Add assign/release controls and a reserve roster in `src/ui/map/mapView.ts`; use `getAssignedFormationIds` for the plan checkboxes, and release or block reserve status when a reserve is given an order.
