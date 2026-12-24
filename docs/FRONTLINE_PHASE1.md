# Project Frontline — Phase 1: provinces and regiments

This branch adds Frontline-owned provincial geography, national control,
regiments and the first visible province overlay on the OpenFront Benelux map.

## Geography

The prototype contains all 26 present-day Admin-1 regions of Belgium, the
Netherlands and Luxembourg. The polygon geometry comes from Natural Earth
1:10m Admin-1 States and Provinces v5.1.2. Source URL, licence and SHA-256
provenance are stored with the dataset. Neighbours are derived from shared
polygon boundary segments; point-only contact does not create a route.

These are present-day administrative boundaries, **not** the historical
political borders of 1940. The prototype is a geographic/engine integration
test. Historical scenario geometry and national control must be researched
and authored separately.

## Political state and regiments

Every province has immutable sovereignty and mutable effective control.
Regiments are independent entities with personnel, organization, readiness,
branch, position and orders. They are not OpenFront pooled troops or
per-tile ownership. Deterministic shortest routes use friendly provinces only,
and each provincial crossing rechecks control.

The opening test theatre starts with Belgian infantry in Antwerp, Dutch
infantry in Noord-Brabant and Luxembourg infantry in Luxembourg.

## Visible overlay

On the OpenFront Benelux map only, a Frontline-specific overlay draws the
regional shapes, subdued national colours, brighter international borders and
small regiment markers over the existing WebGL map. It uses a provisional
affine fit to seven named OpenFront map anchors (about 29-tile RMS residual at
1604×1444); alignment must be manually inspected in the actual browser before
this projection is relied on for movement or combat.

## Next

1. Verify the province overlay visually against the Benelux terrain raster and
   improve its coordinate projection.
2. Add clickable province selection and regiment selection.
3. Wire movement orders into the game interface and deterministic worker.
4. Add fronts, occupation and logistics.

This slice does not change OpenFront's multiplayer protocol, player tile
ownership, pooled troop combat, or server services.
