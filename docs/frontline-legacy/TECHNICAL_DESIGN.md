# Technical design

## Current baseline

- Browser application: Vite + TypeScript.
- Tests: Vitest.
- UI: plain HTML and CSS; no component framework.
- Strategic-map renderer: Canvas 2D (`src/ui/map/`).
- Node.js requirement: 22.12.0 or newer.

## Source layout

- `src/sim/`: domain models and simulation rules. No DOM or rendering imports.
- `src/geo/`: physical geography types. No ownership or rendering data.
- `scripts/`: data build scripts; output goes to `public/geo/`.
- `src/data/`: scenario data such as factions, provinces, units and cities.
- `src/ui/`: rendering, layout and input handling.
- `tests/`: model and simulation tests.

## Province model (Task 2b)

- Factions are referenced by stable string IDs.
- Provinces contain stable IDs, names, terrain, owner IDs and neighbour IDs.
- Neighbour links must be reciprocal.
- Connectivity is evaluated through reciprocal links, not one-way references.
- Scenario validation returns structured issue codes and subjects so tools and future editors can report errors without parsing messages.
- The 12-province test theatre is invented fixture data, not historical content.

## Simulation rules

- Keep simulation rules independent of rendering.
- Use stable string IDs for provinces, factions, units and cities.
- Use deterministic seeded data where appropriate.
- Future time progression should use a fixed simulation tick independent of frame rate.
- Save data should carry a version number.

### Fixed-step clock (first simulation milestone)

- `src/sim/clock.ts` owns the simulation clock and has no DOM, Canvas or browser-loop dependency.
- One fixed step is 1,000 ms at 1×. Supported speed values are 0 (paused), 1×, 2× and 4×.
- Elapsed wall time is accumulated. The clock returns the number of complete fixed steps for a future simulation runner to apply to world state; render frames must never directly mutate simulation entities.
- A frame delta is capped at 250 ms so returning from a suspended/background tab cannot trigger a large catch-up burst.
- Fractional progress is preserved across frames, pause/resume and speed changes.
- The browser map view now owns a live simulation runtime for the synthetic command exercise. Pause and 1×/2×/4× controls update the clock; the displayed tick comes from world state. The scenario calendar/date mapping is not implemented.

### Versioned world and step runner

- `src/sim/runner.ts` defines `WorldState<T>` with a schema version, completed tick and domain data.
- `createSimulationRuntime` creates an aligned clock/world pair. Both begin at the same tick.
- `advanceSimulation` advances the clock from elapsed real time, then invokes the supplied world reducer exactly once for each complete fixed step. Partial time produces no world update.
- `advanceWorld` can apply an explicit number of fixed steps in order. Each reducer call receives the next tick and the state returned by the previous call.
- Reducers must be deterministic, side-effect-free and return new domain data; the runner does not import or depend on Canvas, DOM or browser timing APIs.
- Clock/world tick divergence and unsupported world schema versions are rejected rather than silently corrected. This is a versioned in-memory world snapshot foundation, not a complete save/load implementation.

### Initial infantry formation model

- `src/sim/formation.ts` defines the first concrete military entity: an infantry formation with stable ID, faction ID, current province, personnel/maximum personnel, organisation, order and movement progress.
- Formation state is immutable at the API boundary. Factory/order/step functions return new state rather than changing existing formation records.
- Initial orders are `hold` and `advance`. Hold cancels movement and clears progress.
- Advance currently means movement to one adjacent, reciprocally connected **friendly-held** province. Hostile territory is rejected until attack orders and combat resolution exist; an advance order must not silently occupy an enemy province.
- One province-to-province move takes four fixed simulation ticks as an initial gameplay abstraction. This duration is not a historical time claim and should be balanced with the future game calendar.
- Formations are processed in stable ID order while their roster/display order is preserved.
- `src/data/testFormations.ts` contains three explicitly synthetic formations (two Western and one Eastern). It is fixture data and is not loaded into a historical scenario.
- `src/ui/map/mapView.ts` connects the synthetic formations to the browser map, live clock and world-step runner. Players can select a formation and issue Hold or adjacent friendly Advance orders.
- `src/ui/map/infantryLayer.ts` draws tiny chunky pixel figures in screen space. A two-frame marching cycle is driven by simulation time; stationary formations show a small sandbag cue. These marks are presentation only and do not implement entrenchment.
- `src/data/testMapPositions.ts` gives the synthetic test provinces temporary longitude/latitude presentation anchors over the existing physical Europe atlas. Anchors are deliberately fictional: they are not actual province centroids, historical deployments or changes to political/geographic data.
- Map click selection uses a small hit radius while pointer drags continue to pan. Pixel rendering uses integer-sized rectangles and disables image smoothing.
- This is a developer command exercise on the existing strategic atlas, not a separate tiny battlefield or the final game map.

### Operational plans and fallback lines
- `src/sim/operationPlan.ts` stores validated `defensive-line`, `offensive-axis` and `fallback-line` plans. Defensive and offensive plans hold explicit formation-to-sector assignments; a fallback plan instead references one existing defensive line and stores per-formation withdrawal links.
- Main-front assignments remain authoritative. A fallback line does not assign the same regiment to a second operation or remove it from the front. Each linked regiment must still be stationary in the province recorded on its parent defensive line (Hold order, no movement progress) when the fallback plan is confirmed.
- Fallback routes use only friendly-held, reciprocally adjacent provinces. The first route province is the selected front regiment's current sector; subsequent route provinces are rear-sector candidates. Each selected regiment is linked to a distinct rear sector.
- For every source-to-target pair, the domain layer finds a shortest reciprocal friendly-territory path by breadth-first search. Neighbour IDs are traversed in lexical order to resolve equal-length paths deterministically. A deterministic bipartite matching allocates unique rear sectors and can move an earlier choice if a later regiment has fewer reachable choices.
- Only one fallback line may be linked to a defensive front. Removing a regiment from the main front also removes its withdrawal link; cancelling the parent front removes the linked fallback plan. Detaching a fallback link alone leaves the main-front assignment intact.
- The player selects a defensive front, drags a friendly fallback line from a stationed formation marker, then chooses which regiments on that front receive withdrawal links. The map renders the fallback line and each individual withdrawal path.
- These are contingency records only. Confirming a fallback plan does not move or retreat a regiment, change ownership, resolve combat or account for supply. A later execution order must use supply-aware movement and explicit retreat/command rules.

## Design constraints

- Prefer a compact, legible strategic map and purpose-built interfaces.
- Avoid generic dashboard patterns, robotic copy, gratuitous gradients/glow and decorative UI.
- Historical data must be sourced and distinguished from gameplay abstractions.

## Geography pipeline

`node scripts/build-geodata.mjs` downloads Natural Earth v5.1.2, clips it to 11°W–27°E, 41°–57°N (plus a 2° margin), rounds to 0.001° and writes `public/geo/central-europe.json` (about 1.1 MB, 330 KB gzipped). The output is committed so the app needs no network source at runtime. Source file SHA-256 hashes are stored in the output.

Display is Web Mercator. Data stays in longitude/latitude; future distance and movement rules must use geodesic distances, not screen or Mercator units.

Political data references geography by location and never modifies it. Procedural worlds should produce the same `Geography` shape.

### Data sources

| Layer | Source | Licence | State |
| --- | --- | --- | --- |
| Land, islands, rivers, lakes, range names, peaks | [Natural Earth 1:10m](https://github.com/nvkelso/natural-earth-vector) | Public domain | In use |
| Elevation | [Copernicus DEM GLO-90](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM) (a surface model: includes buildings and canopy) | Free licence with a required source notice | Planned |
| Land cover | [ESA WorldCover 2021](https://worldcover2021.esa.int/download) | CC BY 4.0, attribution required | Planned |
| Detailed rivers | [HydroRIVERS](https://hydrosheds.org/page/hydrorivers) | HydroSHEDS licence; read before redistributing | Candidate |

Processing needed: DEM tiles to contours, hillshade and slope; land cover resampled and generalised into tiled classes. Both will need level-of-detail tiles, not a single JSON file.

### Known limits

- Coastlines, rivers and lakes are present-day. Parts of the Netherlands differ substantially from 1914–1945. Lakes tagged as reservoirs or dated after 1945 are omitted; this filter is not a historical audit.
- WorldCover is also modern, so historical forest and built-up extent will need separate sources or a stated abstraction.
- Natural Earth is generalised. It is not enough for tactical close zoom.


## Geographic provinces

- Province boundaries use Natural Earth 1:10m Admin-1 States/Provinces, pinned to v5.1.2 and verified by source SHA-256.
- The committed runtime asset is public/geo/provinces/provinces.json. The worldwide source GeoJSON is fetched in memory by scripts/build-provinces.mjs and is not stored under public/.
- Polygon and MultiPolygon coordinate nesting follows GeoJSON exactly. Interior rings are retained as holes; geometry is not clipped to the map window, so the Canvas viewport performs visual clipping without altering topology.
- Feature selection uses at least one source vertex inside the map extent plus a 1° margin. Coordinates are rounded to 0.001° for the strategic map.
- Natural Earth Admin-1 is modern administrative geography, not a reconstruction of borders or subdivisions in 1914–1945. It must not be treated as a historical ownership scenario without a separate dated political dataset.
- Geographic province identity is separate from simulation ownership. No historical faction ownership is assigned to these modern subdivisions.


### City production and forward depot engineering (Task 5d)

- City supply sources may define \`productionPerTick\`; at every fixed simulation tick their stock increases by that amount, capped at \`stockCapacity\`. This is an abstract city/industry supply output, not a detailed factory or civilian economy.
- City sources may also define \`constructionPointsPerTick\`. These points accumulate in a faction-level engineering pool. The synthetic city fixture produces one engineering point per tick; each faction also begins with a small fixture allocation.
- A depot source may define a \`restockTarget\`. If its stock is below that level, the network automatically dispatches cargo from another friendly source along the normal capacity- and travel-time-constrained route graph. Cargo delivered to a depot enters its source stock (up to its source capacity) so it can be sent onward on a later tick. Depots therefore act as intermediate forward distribution points.
- \`getBuildableDepotProvinceIds\` lists empty friendly provinces that border an existing friendly supply node through a reciprocal province boundary. \`buildForwardDepot\` spends five engineering points, creates a forward depot with finite stock/storage/dispatch capacity and automatically lays a road link to one adjacent friendly node.
- \`relocateForwardDepot\` spends three engineering points and moves a constructed depot only to an empty, friendly, adjacent-connected site. A relocation is refused while a convoy's route references that depot. The old site becomes a junction and all former incident edges are rewired to it, preserving the existing road/rail network. The depot's stock and source identity move with the depot.
- \`repairSupplyEdge\` spends two engineering points and repairs up to 25 percentage points of structural damage per action. It does not remove interdiction; enemy pressure must be addressed separately. Only a faction's own route can be repaired.
- The logistics UI exposes engineering points, legal forward-depot sites, depot relocation targets and damaged friendly routes for the selected formation's faction. Construction controls remain disabled when the target is illegal, the selected depot/route is ineligible or engineering points are insufficient.
- This remains an abstract development fixture: engineering output, construction prices, city stock output and depot link geometry are gameplay balancing numbers, not historical measurements. Production buildings, civilian labour markets, construction queues, depot vulnerability and convoy combat are not implemented yet. Players can repair infrastructure damage, but enemy interdiction/security is future work.


### Distinct supply classes (Task 5e-a)

- \`src/sim/supplyClasses.ts\` stores food, ammunition and fuel as separate whole-number stocks at each supply node. Each class has independent stock, storage ceiling, production, reserve target, shipment cargo and formation delivery coverage. A shortage of one class does not silently consume another class's stock.
- City production replenishes its class inventories independently and respects each class's stock ceiling. Forward depots carry separate class inventories and restock each class over the ordinary road/rail graph. Newly built depots gain class inventories automatically; relocating a depot keeps the commodity stock with its stable node ID.
- A commodity convoy identifies its cargo class and follows a deterministic route over the existing supply network. Existing general-store shipments, in-flight commodity shipments and newly dispatched commodity shipments reserve the same road/rail throughput. Source dispatch capacity is also shared with general-store dispatch for the current tick.
- Current initial demand profiles are explicit gameplay abstractions: infantry needs food and ammunition but no fuel; motorized infantry also needs fuel; armour and artillery have different ammunition/fuel intensities. The simulation exposes four profiles even though the live test formation roster is still infantry-only.
- Food and required fuel determine movement coverage. A motorized formation with no fuel is unable to advance; an infantry formation does not need fuel. Food coverage influences persistent supply readiness. Food and ammunition coverage are also combined into a separate combat-coverage figure for future battle resolution; ammunition shortage does not immobilise an infantry formation.
- The selected formation panel shows separate food, ammunition and fuel delivery/requirement percentages. Commodity convoys have distinct small map markers so their cargo type can be recognised on the synthetic logistics overlay.
- Demand coefficients, depot stock targets, city class production, source stock, route capacity and distance are synthetic balance data. No unit-specific historical consumption claims are being made.
- Active convoy security, route escort, ambush/raiding and shipment losses are not implemented in this subtask. Supply-aware fallback execution is also still pending; a fallback plan remains a contingency record and does not yet issue a retreat.


### Convoy escort, route security and deterministic raids (Task 5e-b)

- \`SupplyEdge.securityPercent\` represents the player's assigned route escort/security strength from 0–100. Routes default to 0% security. \`setSupplyEdgeSecurity\` changes this value immutably for a selected friendly route.
- Structural damage and enemy interdiction still determine usable route throughput. Escort does not restore throughput. It reduces raid risk using \`floor(interdictionPercent * (100 - securityPercent) / 100)\`; a fully secured route has zero raid risk but remains impassable if interdiction has reduced capacity to zero.
- Each in-transit general or commodity shipment identifies its currently traversed road/rail edge from route edge travel ticks. Raid resolution uses a deterministic FNV-1a roll derived from shipment ID, active edge ID and simulation tick. The same shipment/route/tick always produces the same roll; no render-frame randomness is used.
- A successful raid removes one quarter of the remaining cargo (rounded up, with at least one unit lost). The remaining shipment continues; an empty shipment is destroyed. Arrival delivers only the surviving cargo.
- General supply and food/ammunition/fuel cargo each record a \`SupplyRaidEvent\` containing tick, shipment, cargo kind, edge, risk, lost units and remaining units. Recent event histories are capped at 500 entries per supply state.
- The map route layer distinguishes secured links from ordinary or disrupted links. Logistics controls let the player set route escort strength at 0%, 25%, 50%, 75% or 100% for friendly routes. The panel displays current raid risk and the latest cargo-loss incident.
- This is an abstract route-security allocation, not yet an actual escort formation or convoy unit on the map. No escort manpower, vehicle or fuel cost is charged. Enemy AI does not yet create interdiction/ambush pressure dynamically; tests and future combat systems can apply interdiction through the existing edge-condition API. Active tactical combat or interception of escorts is not implemented.


### Supply-aware fallback and retreat execution (Task 5e-c)

- \`FormationOrder\` includes a \`retreat\` order with the linked fallback plan ID, the regiment's precomputed province path and a current path index. Imported retreat orders are validated: no repeated provinces, every sector remains friendly-held, each border is reciprocal/adjacent and the current index must match the formation's province.
- \`issueFallbackRetreats\` in \`src/sim/retreat.ts\` converts a confirmed fallback contingency into actual retreat orders. It first validates every linked regiment and path before changing anything; one invalid link rejects the entire command with no partial retreat.
- Every regiment must still be holding its recorded defensive-front sector, have a current supply node and supply report, meet the minimum 50% movement coverage and 25% readiness thresholds, and carry at least one fixed-tick food reserve plus any fuel required by its unit profile. Ammunition is not a movement prerequisite.
- Once every linked regiment passes, the command issues retreat orders and detaches those regiments from the parent defensive front. The linked fallback contingency and parent plan are removed when their final assignments are released. The original input formation and operation states remain unchanged.
- Retreat movement follows the stored geographic route in order, one adjacent friendly province at a time. Each sector transition takes the same four fixed simulation ticks as an ordinary friendly advance. Intermediate arrivals update the route index; arrival at the assigned rear sector changes the regiment to Hold.
- Retreat orders use the normal movement supply/readiness gate on every tick. If coverage or readiness becomes critical, movement pauses but the retreat order and route index are retained. If the next province becomes hostile or ceases to be reciprocally adjacent, movement pauses without silently changing ownership or finding an alternate route. Replanning requires a new valid command.
- The map interpolates retreating markers along their current route leg and draws a distinct withdrawal line. Each confirmed fallback plan has an \`Execute withdrawal\` control; failures explain why the whole linked withdrawal cannot proceed.
- This first version uses the existing abstract infantry movement and supply model. Intermediate route sectors without an active supply node will not generate a positive local delivery report, so a long retreat can pause there until logistics/infrastructure is improved. Escort security is abstract; no retreat combat, rearguard action, hostile crossing or capture is implemented.


### First deterministic combat and after-action reports (Task 6a)

- \`src/sim/combat.ts\` is a pure fixed-tick battle resolver. It accepts prepared attack formations and friendly formations defending inside the adjacent hostile-held target. It has no DOM, Canvas or browser dependencies.
- An attack order can only be issued by a stationary, holding formation against an adjacent hostile-owned province. The attacker remains in its original province while it accumulates four fixed preparation ticks; the battle resolves on the subsequent world step.
- Effective participant power uses current personnel, organisation, supply readiness, food coverage and ammunition coverage. Prototype power is calculated as:
  \`personnel × (0.45 + organisation × 0.0055) × (0.5 + readiness × 0.005) × (0.5 + foodCoverage × 0.005) × (0.5 + ammunitionCoverage × 0.005) × preparationMultiplier\`.
- Preparation adds 2.5% per completed tick, up to 10% at four ticks. If every defending formation is holding, the defending group receives a 10% defensive-posture multiplier.
- Defender terrain multipliers are: plains 1.00, forest 1.18, hills 1.25, mountains 1.50, marsh 1.12 and urban 1.40. These are initial gameplay-balancing values, not historical combat equations or empirically calibrated estimates.
- Food and ammunition coverage are treated separately in effective power and in the report. The causes distinguish food shortages from ammunition shortages, and also explain material terrain, holding, preparation, organisation and strength advantages.
- A deterministic comparison produces one of three outcomes: attacker advantage, defenders hold, or unopposed (no living defenders). Both sides can suffer personnel casualties and organisation losses. The attacker returns to Hold after the engagement. Outcomes and participant results are kept in a bounded recent report history.
- Each participating formation expends up to \`ceil(personnel / 150)\` ammunition units in a battle, capped by its local ammunition stock. The cost is deducted from that province/faction's commodity supply node; the commodity report's local ammunition reserve is updated. An unopposed engagement does not expend ammunition.
- The map lets the selected formation choose an adjacent hostile province, displays preparation progress and presents the latest after-action report relevant to the selected attacker or defender. The report includes ammunition expenditure in addition to losses and causes.
- **Control/occupation is deliberately not resolved here.** The attacker does not move into the target and province owner data remains unchanged after a battle, even when the attacker gains the advantage or the defenders are eliminated. Do not infer control from a battle outcome; a later explicit occupation step must determine who can take and hold the sector.
- Still missing: frontage, entrenchment, artillery, reserves, combined arms, flanking, encirclement, battle-triggered retreats/rearguards, equipment losses and enemy operational decisions. These remain future Task 6/7 work.



### Mutable province control and explicit occupation (Task 6b)

- \`src/sim/occupation.ts\` owns a mutable \`ProvinceControlState\` overlay. The original \`Theatre\` and geographic province dataset remain unchanged; \`getControlledTheatre\` derives a current-owner view for simulation rules and command validation.
- Battle resolution never changes province control. An occupation target becomes available only after a matching \`unopposed\` battle report (no living defenders), while the attacking formation is still alive, stationary and holding in a reciprocal adjacent sector. A successful attacker-advantage report with surviving defenders is not enough.
- \`issueOccupationOrder\` is a separate player action. It requires current general-supply coverage and readiness, class movement coverage and readiness, and enough local food plus any required fuel for one tick. It creates an occupation record; it does not immediately transfer control or move the formation.
- Each occupation takes four fixed simulation ticks. Progress is evaluated in the world reducer. The order pauses if supply/readiness becomes inadequate or a convoy is still using a supply node in the target sector. The controller does not change during a pause.
- An occupation cancels if the occupying formation leaves its staging province, receives another order, dies, or the target ceases to be hostile-held and adjacent. If enemy formations return to the target before completion, the order cancels and no ownership changes.
- Only after all four ticks complete does the controller overlay transfer the target province to the occupying faction and move the occupier into that sector in Hold. A bounded occupation event records completion/cancellation and its cause.
- Supply nodes and food/ammunition/fuel stock at the captured province transfer to the new controller without losing their stock. Captured city sources stop generating supply and engineering output until a future reconstruction/recovery system restores production. Existing route edges remain recorded, but normal faction-safe routing will not use a link through newly hostile-controlled territory.
- The map exposes a \`Begin occupation\` control and reports available targets, progress or the latest completion/cancellation. The command layer now uses the current controller overlay for movement/attack target legality, operational planning, fallback execution and depot-site eligibility; geography and province identity remain static.
- Combat casualties round to at least one loss for any positive loss percentage when personnel remain, preventing a one-person defending remnant from becoming permanently impossible to eliminate due to rounding.
- This is a first occupation model, not a complete political/administrative system. Surrender, prisoner handling, garrison requirements, civilian reaction, resistance, infrastructure sabotage, contested occupations, counterattacks during occupation and occupation recovery/repair are future work. All tick durations and supply thresholds remain synthetic gameplay settings.


### Terrain frontage and entrenchment (Task 6c-a)

- Combat applies a terrain-specific maximum number of personnel able to engage at once. Prototype capacities are plains 1,200; forest 800; hills 700; mountains 650; marsh 550; urban 650. These are balancing abstractions, not historical frontage measurements.
- Where a group exceeds frontage, positions are allocated proportionally by formation personnel. Fractional remainders use stable formation-ID ordering, so the first displayed regiment does not receive arbitrary priority.
- Battle reports show terrain frontage capacity, committed personnel per side and the percentage of each force that could engage. Casualties and ammunition expenditure are calculated from engaged personnel; personnel held outside frontage are not treated as if they all fought simultaneously.
- Terrain defence remains a separate multiplier. Mountain frontage is set at 650 so the sector remains narrow while the explicit terrain defence benefit remains meaningful.
- A stationary formation gains 2 entrenchment percentage points per fixed tick while it has at least 50% general-supply coverage and at least 25% supply readiness. Entrenchment caps at 100%. A supply shortfall pauses digging-in progress.
- Advance, attack and retreat orders clear entrenchment. A formation must be holding to build it. The selected-unit panel displays current entrenchment.
- Entrenchment applies only to defenders. It adds up to 30% defensive combat power at 100% entrenchment; the after-action report identifies the defender's dig-in percentage and resulting cause. An attacker cannot carry a defensive entrenchment bonus into an assault.
- This remains a first operational abstraction: no separate trench construction levels, engineer units, fortifications, wire, bunkers, artillery preparation, frontage assignment UI or regiment rotation through reserves are implemented yet.

### Field-artillery support formations (Task 6c-b-a)

- The formation contract recognises infantry and field artillery. Both occupy a province, move through friendly adjacency and use fixed-tick orders; artillery cannot issue direct assault orders.
- A holding artillery formation in a friendly province adjacent to an attack target may support an attack. Defensive artillery may support from the defended province or an adjacent friendly province. Moving, retreating or attacking batteries cannot provide support.
- Support requires at least 50% overall supply readiness, at least 50% ammunition coverage and a non-empty local ammunition reserve. Each battery expends two ammunition units per 100 personnel (rounded up to the next 100) when it fires.
- Support power is deterministic, derived from battery personnel, readiness, ammunition coverage and available rounds, and capped at 25% of the supported side's direct-line power. It does not consume infantry frontage or take direct infantry casualties in this first pass.
- Fired battery IDs, support power and ammunition expenditure are recorded separately in the after-action report. Shells are deducted from the battery's local commodity node. Each battery can support at most one battle per simulation tick; deterministic target and formation ordering decides which eligible engagement receives it.
- Values and thresholds are first-pass gameplay abstractions, not historical firing rates, ammunition tables or empirically calibrated combat equations. The demo battery and map anchors are synthetic.

### Reserve assignments (Task 6c-b-b-a)

- A defensive line may carry `reserveAssignments` (formation ID, station province, tick), separate from `formationAssignments`. The field is absent when empty, so existing plans keep their shape and world-state version 1 is unchanged.
- `assignReserve` in `src/sim/reserve.ts` accepts holding, stationary infantry of the line's faction, in friendly territory off the line's route, with a reciprocal friendly land route to at least one route province. "Behind the line" is not otherwise tested; a flank province qualifies.
- `getAssignedFormationIds` covers both rosters, so a formation holds at most one frontline or reserve assignment. Reserves cannot join a fallback line, which only links frontline regiments.
- Cancelling a line, or removing its last frontline formation (including by executing a withdrawal), also releases its reserves.
- Assignment is validated when made only. It does not move, supply or commit the formation, combat does not read it, and later orders or territory changes do not release it.
- Artillery is excluded for now: a holding battery already gives support fire by range, and reserve status for it needs its own rule.


## Low Countries geography slice

`src/data/lowCountries.ts` maps the 12 existing exercise fixture slots to Natural Earth Admin-1 provinces in Belgium, the Netherlands and Germany. Ownership is invented scenario state (Belgium and the Netherlands assigned to the western side; Germany to the eastern side); the geometry is modern and is not presented as 1940 political geography. The immutable Natural Earth polygons remain separate from the mutable province-control overlay.

`src/geo/theatreGeometry.ts` derives adjacency from shared polygon border segments, finds interior marker points using a point-in-polygon test and builds deterministic province-pair march paths. The map renderer draws ownership tint, country boundaries, control boundaries, province labels and supply-node labels. Formation and convoy markers interpolate along the corresponding province-pair route. The first theatre has 12 provinces and does not yet include France.

The current supply fixture has not been rebalanced or corrected by this geography change. Food and ammunition starvation remain open; investigate production, initial stocks, dispatch, route capacity, travel, delivery and consumption before changing rates.
