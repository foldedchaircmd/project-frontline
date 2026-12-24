# Project Frontline — Phase 1: provincial control and regiments

This branch adds the first Frontline-owned simulation package on top of the
OpenFront foundation. It is a domain-model slice, not yet connected to the
in-game WebGL renderer or OpenFront worker.

## Geography

The prototype theatre contains twelve Belgian and Dutch Admin-1 regions:
Hainaut, Belgian Limburg, Flemish Brabant, Namur, Luxembourg, East Flanders,
West Flanders, Antwerp, Liège, Walloon Brabant, Noord-Brabant and Dutch
Limburg.

Their polygon geometry is taken from Natural Earth 1:10m Admin-1 States and
Provinces, v5.1.2. The data is public domain. The upstream dataset hash and
source URL are retained with the data. Neighbours are derived from shared
polygon boundary segments; a point-only touch does not create a route.

**Historical accuracy note:** these are present-day administrative boundaries,
not 1940 borders. They provide a real, testable geographic prototype only.
Historical scenario geometry and country control must be sourced separately.

## Political state

Every province has immutable scenario sovereignty and mutable effective
control. Occupation changes the latter only. It does not silently rewrite the
former.

## Regiments

Regiments are independent entities with nation, branch, personnel,
organization, readiness, current province and order. They are not OpenFront
pooled troops or per-tile ownership.

Movement orders use a deterministic breadth-first route over provinces under
friendly control. Infantry currently takes two simulation ticks per provincial
move, artillery three, and armour/motorised one. These are prototype tuning
values, not historical movement rates. Each tick rechecks control before the
regiment crosses the next provincial boundary.

## Initial scenario state

The prototype starts one Belgian infantry regiment in Antwerp and one Dutch
infantry regiment in Noord-Brabant. The shared Antwerp–Noord-Brabant boundary
is represented as a frontline contact.

## Next integration work

1. Associate OpenFront map tiles with these province IDs.
2. Expose province controllers and regiment positions in a deterministic
   worker snapshot/update contract.
3. Draw province boundaries, controller tint and regiment markers as
   Frontline-specific WebGL render layers.
4. Add selection and movement-order input to the Frontline HUD.

This package deliberately does not alter OpenFront's player tile ownership,
troop pool, combat, or multiplayer protocol.
