# Technical design

## Current baseline

- Browser application: Vite + TypeScript.
- Tests: Vitest.
- UI: plain HTML and CSS; no component framework.
- Strategic-map renderer: Canvas 2D (\`src/ui/map/\`).
- Node.js requirement: 22.12.0 or newer.

## Source layout

- \`src/sim/\`: domain models and simulation rules. No DOM or rendering imports.
- \`src/geo/\`: physical geography types and elevation queries. No ownership data.
- \`scripts/\`: offline data-build scripts; derived output goes to \`public/\`.
- \`src/data/\`: scenario data such as factions, provinces, units and cities.
- \`src/ui/\`: rendering, layout and input handling.
- \`tests/\`: model, geography and simulation tests.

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

## Design constraints

- Prefer a compact, legible strategic map and purpose-built interfaces.
- Avoid generic dashboard patterns, robotic copy, gratuitous gradients/glow and decorative UI.
- Historical data must be sourced and distinguished from gameplay abstractions.

## Geography pipeline

\`node scripts/build-geodata.mjs\` downloads Natural Earth v5.1.2, clips it to 11°W–27°E, 41°–57°N (plus a 2° margin), rounds to 0.001° and writes \`public/geo/central-europe.json\`. Source file SHA-256 hashes are stored in the output.

Display is Web Mercator. Data stays in longitude/latitude; future distance and movement rules must use geodesic distances, not screen or Mercator units.

Political data references geography by location and never modifies it. Procedural worlds should produce the same \`Geography\` shape.

### Elevation pipeline

Copernicus DEM GLO-90 is processed offline by \`scripts/build-terrain.py\`. The first committed game sample is N45 E006 (Alps); the original Cloud Optimized GeoTIFF is downloaded only on the GitHub Actions runner and never stored in the repository.

Derived data in \`public/terrain/alps/\` is a little-endian Int16 height grid, an RGBA hillshade PNG and JSON metadata. \`src/geo/terrain.ts\` loads the physical height grid and exposes \`elevationAt(lat, lon)\` using bilinear interpolation. Its return value is metres or \`null\` outside the sample/where NoData prevents interpolation. This module has no DOM or Canvas dependencies.

The Canvas renderer places the hillshade using the same Web Mercator projection as geographic paths, clips it to the land geometry, feathers the tile edge and suppresses it at Europe overview zoom. Relief is not a decorative substitute for missing data: regions outside the Alps sample remain uncovered.

### Data sources

| Layer | Source | Licence | State |
| --- | --- | --- | --- |
| Land, islands, rivers, lakes, range names, peaks | [Natural Earth 1:10m](https://github.com/nvkelso/natural-earth-vector) | Public domain | In use |
| Elevation | [Copernicus DEM GLO-90](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM) | Required source notice; consult full product terms | Alps sample implemented; wider coverage pending |
| Land cover | [ESA WorldCover 2021](https://worldcover2021.esa.int/download) | CC BY 4.0, attribution required | Planned |
| Detailed rivers | [HydroRIVERS](https://hydrosheds.org/page/hydrorivers) | HydroSHEDS licence; read before redistributing | Candidate |

Copernicus GLO-90 is a Digital Surface Model, not a bare-earth DTM. Vegetation and buildings may be represented. Product documentation specifies EGM2008; the inspected sample GeoTIFF tags did not themselves identify the vertical datum.

### Known limits

- Elevation coverage currently consists only of the N45 E006 Alps tile; no elevation is fabricated outside it.
- Coastlines, rivers and lakes are present-day. Parts of the Netherlands differ substantially from 1914–1945. Lakes tagged as reservoirs or dated after 1945 are omitted; this filter is not a historical audit.
- WorldCover is also modern, so historical forest and built-up extent will need separate sources or a stated abstraction.
- Natural Earth is generalised. It is not enough for tactical close zoom.
