# Task 2c-terrain: real elevation and hillshade (Alps sample)

**Blocked until** the geographic foundation (`20f1593`) is merged into `main`.

## Sample
- One 1° × 1° tile, N45 E006 (includes Mont Blanc).
- Expected name: `Copernicus_DSM_COG_30_N45_00_E006_00_DEM` (`30` means 3 arc-seconds). **Not yet listed or downloaded.**

## Source
- Copernicus DEM GLO-90, public S3 bucket `copernicus-dem-90m` (eu-central-1), no AWS account needed.
- Cloud Optimized GeoTIFF. Ocean areas have no tiles; treat as 0 m.
- It is a **surface** model: heights include buildings and vegetation.
- Registry: https://registry.opendata.aws/copernicus-dem/

## Required notice (adapted data)
> produced using Copernicus WorldDEM-90 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved

Read the full licence for its disclaimer terms before shipping:
https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM

## Preprocessing (offline script, not in the browser)
1. Download the one tile. Keep the source file out of Git.
2. Verify size, spacing, vertical datum (expected EGM2008) and nodata from the file itself.
3. Export a little-endian Int16 height grid (metres) plus JSON metadata: bounds, width, height, nodata, source, notice.
4. Expected size: 1200 × 1200 samples = 2.88 MB uncompressed as Int16 (estimate).

## Rendering
- Compute hillshade from the height grid and multiply it softly over the parchment fill.
- Use different x and y spacing: about 65 m east-west and 93 m north-south at 45.8° N.
- Draw rivers, lakes and borders above the shading.

## Simulation query
- `elevationAt(lat, lon): number | null`, bilinear interpolation, `null` outside loaded tiles.
- Physical data only. No ownership fields.

## Done when
- Tests cover `elevationAt` (known sample points, edges, outside coverage) and slope on a synthetic ramp.
- A summit and a valley floor match an independent reference within a stated tolerance.
- Relief is visually checked and aligns with the existing coast/river projection.
- The notice is visible in the app.
- `npm test`, `npm run build` and `npm audit --audit-level=high` pass.

## Out of scope
Other regions, land cover, province selection (2d), warfare systems.
