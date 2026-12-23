# Task 2c-terrain: real elevation and hillshade (Alps sample)

## Scope

This phase establishes the first real elevation-data pipeline using one Copernicus DEM GLO-90 tile: N45 E006 (the Alps, including the Mont Blanc sample). It does not provide European-wide elevation coverage.

## Source and verified audit

- Product: Copernicus DEM GLO-90, a Digital Surface Model (DSM).
- Tile: `Copernicus_DSM_COG_30_N45_00_E006_00_DEM`.
- Public source: `https://copernicus-dem-90m.s3.eu-central-1.amazonaws.com/`.
- Tile dimensions: 1200 × 1200 samples, Float32, EPSG:4326, nominal 3-arc-second spacing.
- The tile covers one degree by one degree. The “30” in the product name refers to 3 arc-seconds, not a 30-metre or one-pixel tile.
- The audit on branch `terrain/dem-source-audit` checked the official inventory and object availability. Its result is recorded in GitHub Actions run 51292975211.
- The inspected sample's source elevation range was approximately 244 m to 4,792.661 m. The sample near 45.8326° N, 6.865° E returned 4,792.661 m.
- The sample GeoTIFF tags did not identify the vertical datum. EGM2008 (EPSG:3855) is taken from the Copernicus product specification, not inferred from those tags.

The product is a surface model. Vegetation, buildings and infrastructure may contribute to elevations; it must not be described as a bare-earth DTM.

## Build pipeline

`scripts/build-terrain.py` downloads the one COG into a temporary directory on the GitHub Actions runner. It verifies the dimensions, horizontal CRS, north-up affine transform, data count and valid sample range. The original COG is not committed.

The derived assets are written to `public/terrain/alps/`:

- `height.int16le`: row-major, north-to-south, signed Int16 metres in little-endian byte order. Invalid pixels use -32768.
- `hillshade.png`: RGBA relief shade reprojected to EPSG:3857 for the Canvas renderer. East-west ground spacing varies by latitude using cos(latitude); the edge is feathered to avoid a hard tile outline.
- `metadata.json`: source, licence, attribution, bounds, pixel-centre coordinates, dimensions, datum caveat, NoData, encoding and processing notes.

The script rounds Float32 metre heights to the nearest metre using NumPy's round-to-even operation and reads the output back to verify its byte size and sample values. A diagnostic report is uploaded by the workflow.

`.github/workflows/terrain-build.yml` runs on changes to the processor/dependencies/workflow on `terrain/alps-elevation`, and can also be manually dispatched. It commits only derived assets using the workflow's repository-scoped `GITHUB_TOKEN`. The original COG and temporary downloads stay out of Git.

## Runtime and rendering

- `src/geo/terrain.ts` owns physical elevation only; it has no Canvas or DOM dependency.
- `loadTerrainTile()` loads the metadata and Int16 grid.
- `elevationAt(lat, lon)` returns bilinearly interpolated metres, or `null` outside coverage or where an interpolation needs NoData.
- The map renderer reprojects the tile bounds through the same Web Mercator `project()` function as the geographic paths.
- The relief is clipped to Natural Earth land, multiplied softly over the parchment fill, and hidden at Europe overview zoom. Rivers and lakes are painted above it.
- Other regions remain unshaded and return `null`; no synthetic elevations are invented.

## Attribution and licence

The app exposes the required source notice in its relief-source disclosure:

> produced using Copernicus WorldDEM-90 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved

Read and comply with the full Copernicus DEM product/licence information before redistributing or shipping the assets:
https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM

## Current implementation verification (2026-12-23)

The Alps asset workflow passed (GitHub Actions run 51298589548). It produced:
- Int16 height grid: 2,880,000 bytes (1200 × 1200 × 2).
- EPSG:3857 hillshade: 1200 × 1712 pixels.
- Metadata records the original geographic bounds and projected hillshade bounds.

Project CI passed on draft PR #2 (run 51299159604): 43 tests, production build and `npm audit --audit-level=high`.

Desktop/mobile browser screenshot review remains outstanding. This phase stays incomplete until that review is performed and the draft PR is reviewed.

## Verification required before marking complete

- `npm test`, `npm run build`, and `npm audit --audit-level=high` pass in CI.
- The GitHub Actions terrain build downloads and validates N45 E006 and produces all three derived assets.
- Tests cover pixel-centre alignment, bilinear interpolation, row orientation, half-cell edges, NoData, and outside coverage.
- The generated Mont Blanc reference remains within one metre after Int16 rounding.
- A rendered browser view is visually checked at Europe overview and close Alps zoom, including desktop and mobile. Do not claim this visual check until it has actually been performed.

## Out of scope

Other DEM tiles, complete European elevation coverage, land cover, province selection, and warfare systems. The full source audit inventory is not a commitment to download or commit every source COG.
