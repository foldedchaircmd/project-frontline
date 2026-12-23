# HANDOFF — Project Frontline

## Snapshot

- Date: 2026-12-23
- Branch: gameplay/provinces
- Base: main at b0f8a290359dd81bac824f36a19d05c5dc9f0f08
- Pull request: #3, draft, not merged.
- Scope: real geographic province boundaries and ownership state foundation.

## Implemented

- Natural Earth 1:10m Admin-1 v5.1.2, filtered to the map extent plus a 1° margin.
- 1,357 geographic features: 1,257 Polygon features and 100 MultiPolygon features.
- 1,572 polygon parts, 1,615 rings and 43 interior holes.
- 204,775 coordinate positions retained at 0.001° precision.
- Source SHA-256: 22d0e3ad85eb3e27f17cabf8ba2d50e554fbc27a87796ff891d958185da62fb5.
- Canvas 2D province boundaries at regional zoom, using the existing Web Mercator projection.
- Immutable scenario ownership state helpers. No historical ownership is assigned yet.

## Corrections in this update

- Corrected Polygon coordinate nesting. The previous generator added an extra array level to Polygon geometry, so the renderer could not traverse those rings correctly.
- Expanded tests to inspect real GeoJSON nesting, closed rings, MultiPolygon coverage, interior holes and coordinate validity.
- Pinned and labelled the source consistently as Natural Earth v5.1.2.
- Removed the 40 MB raw worldwide GeoJSON from public/. The build script now downloads and checksum-verifies the source in memory; only the regional runtime asset is shipped.
- Raised the province visibility threshold to keep the whole-map overview uncluttered.
- Corrected task status: modern boundaries are implemented; historical scenario ownership colours remain pending.

## Verification

GitHub Actions run 51326939741 passed on commit 917721f94914ad79bf7de5485f5a5edc57d6f09d: 7 test files / 40 tests, production build, and npm audit (0 vulnerabilities).
A deterministic province data-generation check has now been added to CI. The next run must verify the pinned source checksum and confirm that regenerating the committed GeoJSON produces no diff.
No local test/build or rendered browser session was run from this GitHub-only environment. Desktop/mobile visual inspection remains outstanding.

## Limitations

- Natural Earth Admin-1 is contemporary administrative geography, not 1914–1945 political geography.
- Historical ownership requires a dated scenario mapping.
- Province selection/inspection is not implemented.
- Shared borders are drawn from both adjacent features; rendered visual weight still needs review.
- Elevation effects on gameplay remain separate.

## Next

1. Inspect corrected rendering at desktop and mobile sizes.
2. Define the first historical scenario and its province ownership mapping.
3. Implement province selection and inspection, then move to simulation time and units.
