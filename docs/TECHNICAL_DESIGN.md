# Technical design

## Current baseline

- Browser application: Vite + TypeScript.
- Tests: Vitest.
- UI: plain HTML and CSS; no component framework.
- Strategic-map renderer: Canvas 2D (\`src/ui/map/\`).
- Node.js requirement: 22.12.0 or newer.

## Source layout

- \`src/sim/\`: domain models and simulation rules. No DOM or rendering imports.
- \`src/geo/\`: physical geography types. No ownership or rendering data.
- \`scripts/\`: data build scripts; output goes to \`public/geo/\`.
- \`src/data/\`: scenario data such as factions, provinces, units and cities.
- \`src/ui/\`: rendering, layout and input handling.
- \`tests/\`: model and simulation tests.

## Province model (Task 2b)

- Factions are referenced by stable string IDs.
- Provinces contain stable IDs, names, terrain, owner IDs and neighbour IDs.
- Neighbour links must be reciprocal.
- Connectivity is evaluated through reciprocal links, not one-way references.
- Scenario validation returns structured issue codes and subjects so tools and future editors can report errors without parsing messages.
- The 12-province test theatre is invented fixture data, not historical content.

## Faction and scenario definitions (Task 2c-scenario)

- \`FactionDefinition\` extends the existing stable-ID/name faction contract with a display colour and an optional external historical country identifier. Generated factions can omit the historical identifier.
- \`ScenarioDefinition\` records a stable scenario ID, title, Gregorian calendar start date, theatre ID, participating factions and their capital province IDs, plus province-to-faction starting ownership.
- Scenario ownership is separate from geographic province identity. Ownership entries are scenario state; provinces omitted from the ownership map are neutral or unowned.
- \`validateScenario\` is pure and returns structured issue codes and subjects. It checks scenario identity/title/date and theatre reference; faction catalogue IDs; duplicate/unknown participants; missing or nonexistent capitals; capital ownership; unknown ownership provinces/factions; and ownership by non-participating factions.
- The validator accepts neutral provinces by omission. It does not validate CSS colour syntax or cross-scenario ID uniqueness; those belong to a future catalogue/content layer.
- This is a data contract only. The current \`Theatre\` / \`Province.ownerId\` test model and runtime map are not yet migrated to or populated from dated \`ScenarioDefinition\` data.

## Simulation rules

- Keep simulation rules independent of rendering.
- Use stable string IDs for provinces, factions, units and cities.
- Use deterministic seeded data where appropriate.
- Future time progression should use a fixed simulation tick independent of frame rate.
- Save data should carry a version number.

## Presentation and simulation boundary

- Planned formation sprites, pixel animation and zoom-dependent detail belong exclusively to \`src/ui/\`.
- The simulation owns the authoritative formation state: identity, composition/type, position, orders, readiness and any other gameplay attributes adopted by the model.
- The renderer reads that state and may interpolate visual movement between simulation updates. Sprite frames, animation timing, display scale and zoom level must never change simulation outcomes.
- At strategic zoom, formations should remain legible as compact military symbols; closer zoom may reveal more detailed pixel-art infantry, armour, artillery or aircraft formations.
- Pixel artwork is a representation of a formation, not an individual soldier-by-soldier simulation. Do not add sprite assets or animation code as part of the historical map research task.

## Design constraints

- Prefer a compact, legible strategic map and purpose-built interfaces.
- Avoid generic dashboard patterns, robotic copy, gratuitous gradients/glow and decorative UI.
- Historical data must be sourced and distinguished from gameplay abstractions.

## Geography pipeline

\`node scripts/build-geodata.mjs\` downloads Natural Earth v5.1.2, clips it to 11°W–27°E, 41°–57°N (plus a 2° margin), rounds to 0.001° and writes \`public/geo/central-europe.json\` (about 1.1 MB, 330 KB gzipped). The output is committed so the app needs no network source at runtime. Source file SHA-256 hashes are stored in the output.

Display is Web Mercator. Data stays in longitude/latitude; future distance and movement rules must use geodesic distances, not screen or Mercator units.

Political data references geography by location and never modifies it. Procedural worlds should produce the same \`Geography\` shape.

### Data sources

| Layer | Source | Licence | State |
| --- | --- | --- | --- |
| Land, islands, rivers, lakes, range names, peaks | [Natural Earth 1:10m](https://github.com/nvkelso/natural-earth-vector) | Public domain | In use |
| Elevation | [Copernicus DEM GLO-90](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM) (a surface model: includes buildings and canopy) | Free licence with a required source notice | Planned |
| Land cover | [ESA WorldCover 2021](https://worldcover2021.esa.int/download) | CC BY 4.0, attribution required | Planned |
| Detailed rivers | [HydroRIVERS](https://hydrosheds.org/page/hydrorivers) | HydroSHEDS licence; read before redistributing | Candidate |
| Historical state borders | [CShapes 2.0](https://icr.ethz.ch/data/cshapes/) | CC BY-NC-SA 4.0 | Excluded from distributed data for now |

Processing needed: DEM tiles to contours, hillshade and slope; land cover resampled and generalised into tiled classes. Both will need level-of-detail tiles, not a single JSON file.

### Known limits

- Coastlines, rivers and lakes are present-day. Parts of the Netherlands differ substantially from 1914–1945. Lakes tagged as reservoirs or dated after 1945 are omitted; this filter is not a historical audit.
- WorldCover is also modern, so historical forest and built-up extent will need separate sources or a stated abstraction.
- Natural Earth is generalised. It is not enough for tactical close zoom.

## Geographic provinces

- Province boundaries use Natural Earth 1:10m Admin-1 States/Provinces, pinned to v5.1.2 and verified by source SHA-256.
- The committed runtime asset is \`public/geo/provinces/provinces.json\`. The worldwide source GeoJSON is fetched in memory by \`scripts/build-provinces.mjs\` and is not stored under \`public/\`.
- Polygon and MultiPolygon coordinate nesting follows GeoJSON exactly. Interior rings are retained as holes; geometry is not clipped to the map window, so the Canvas viewport performs visual clipping without altering topology.
- Feature selection uses at least one source vertex inside the map extent plus a 1° margin. Coordinates are rounded to 0.001° for the strategic map.
- Natural Earth Admin-1 is modern administrative geography, not a reconstruction of borders or subdivisions in 1914–1945. It must not be treated as a historical ownership scenario without a separate dated political dataset.
- Geographic province identity is separate from simulation ownership. No historical faction ownership is assigned to these modern subdivisions.
