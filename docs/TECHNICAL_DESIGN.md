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
- `src/data/testFormations.ts` contains two explicitly synthetic opposing test formations. It is fixture data and is not loaded into the app or a historical scenario.
- `src/ui/map/mapView.ts` connects the synthetic test formations to the browser map, live clock and world-step runner. Players can select either test formation and issue Hold or adjacent friendly Advance orders.
- `src/ui/map/infantryLayer.ts` draws tiny chunky pixel figures in screen space. A two-frame marching cycle is driven by simulation time; stationary formations show a small sandbag cue. These marks are presentation only and do not implement entrenchment.
- `src/data/testMapPositions.ts` gives the synthetic test provinces temporary longitude/latitude presentation anchors over the existing physical Europe atlas. Anchors are deliberately fictional: they are not actual province centroids, historical deployments or changes to political/geographic data.
- Map click selection uses a small hit radius while pointer drags continue to pan. Pixel rendering uses integer-sized rectangles and disables image smoothing.
- This is a developer command exercise on the existing strategic atlas, not a separate tiny battlefield or the final game map.

### Initial operational plans
- `src/sim/operationPlan.ts` stores validated `defensive-line` and `offensive-axis` plans with explicit formation-to-sector assignments and an ordered province route.
- All assigned formations must belong to the same faction, currently occupy friendly provinces on the route, and hold distinct sectors. Assignments are sorted by route index for deterministic presentation; a formation cannot belong to two confirmed operations at once.
- Defensive lines may traverse only friendly-held, reciprocally adjacent provinces. Offensive axes may traverse friendly provinces and must terminate at the first hostile province; supporting formations may be assigned along the friendly approach but not at the hostile endpoint.
- The player chooses a plan type, starts the drag on the selected formation marker, releases to preview, then assigns eligible regiments already occupying distinct friendly route sectors before confirmation. Individual formations can be detached without deleting the remaining plan.
- These are planning records only. Confirming an offensive axis does not move a formation, start combat or transfer ownership. Automatic movement/reassignment, fallback lines, withdrawal links and plan execution remain unimplemented.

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
