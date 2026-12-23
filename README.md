# Project Frontline

An original, historically grounded strategy game inspired by accessible, browser-based territorial RTS design. Set in the 1914–1945 era, its intended focus is operational planning, fronts, logistics, combined arms, cities and public morale.

## Current state

The app shows a pan-and-zoom physical map of western and central Europe, built from Natural Earth 1:10m data, with a regional-zoom layer of modern Natural Earth Admin-1 boundaries. A fixed-step simulation clock and deterministic, versioned world-step runner now exist in the domain layer. The clock supports pause and 1×/2×/4× speed states; the runner applies one pure world update for each completed tick.

The map now displays three synthetic infantry formations as tiny, chunky pixel figures: two Western regiments and one Eastern regiment. They can be selected from the map or command strip, ordered to hold, or advanced through adjacent friendly test provinces. Marching positions interpolate between fixed simulation ticks; holding formations show a small sandbag cue. Pause and 1×/2×/4× controls are connected to the simulation clock.

The command layer supports drag-drawn defensive lines and offensive axes with multiple regiment assignments. After drawing a route, assign formations already occupying distinct friendly sectors; assignments display in route order and can be detached individually. A fallback line can be linked to a confirmed defensive front. Each selected regiment receives a deterministic friendly-territory withdrawal path to a distinct rear sector. When the player executes the fallback, all linked regiments are validated together for route legality, current supply/readiness and local food/fuel reserves. Successful execution releases them from the main front and issues fixed-tick retreat orders along their stored routes.

A first automatic logistics loop now runs beside the formation simulation. Formations generate supply demand from their current position; friendly city, depot and port sources dispatch finite convoys over a synthetic road/rail network. Route travel time, distance, shared throughput, damage and interdiction affect delivery. The player sets each formation's Low / Normal / High supply priority; the map shows transport links and in-transit convoy markers. Delivered supply affects persistent readiness, and critically undersupplied formations cannot continue an Advance order.

Cities now replenish source stocks autonomously and generate engineering points. The player can build forward depots in eligible friendly sectors, relocate depots while leaving a junction at the old site, and repair structural damage to friendly roads and railways. Engineering points are spent on these works; repairs do not remove enemy interdiction.

Food, ammunition and fuel are tracked as separate supply classes. Infantry, motorized, armour and artillery use different demand profiles. Food and required fuel affect movement and readiness; ammunition availability is exposed separately for later combat effects. Commodity convoys share road and rail throughput with the general supply system and are individually marked on the map.

Route security is now commandable per friendly road/rail link. Assigned escort strength reduces deterministic raid risk, while structural damage and interdiction continue to constrain throughput. Successful raids remove cargo from general, food, ammunition or fuel convoys and appear in a recent incident readout.

Fallback plans can now be executed as real withdrawal orders. Regiments move along the planned friendly route, sector by sector; the order pauses on critical supply/readiness shortages or if its next sector becomes illegal. Ammunition is not required to move, but food and any unit-required fuel are checked before withdrawal begins.

The first combat loop is now connected. A stationary formation prepares an assault against an adjacent hostile province for four fixed ticks. Battle power accounts separately for personnel, organisation, readiness, food and ammunition coverage, preparation and defending terrain; defenders who are holding or dug in gain defensive bonuses. Terrain limits how many personnel can engage at once, so frontage constrains large stacks; casualties and ammunition use are based on troops actually committed. Supplied formations build entrenchment while holding and lose it when they move or attack. The after-action report explains frontage, dig-in, preparation, terrain, supply and ammunition spent.

A battle alone never captures territory. After an unopposed result with no living defenders, a surviving stationary attacker with sufficient supply may receive an explicit occupation order. Occupation takes four fixed ticks; control transfers and the formation enters the sector only after completion. The order pauses when supply is insufficient and cancels if defenders return or the target becomes invalid. Geographic province data stays immutable; current control is stored in a separate simulation overlay. Combat coefficients and terrain factors are synthetic balancing abstractions, not historical equations.

This is still a synthetic command-and-logistics exercise, not the finished game or its intended map scale. City/industry production, engineering output, construction costs and route distances are abstract gameplay figures, not historical data. Route escort is currently an abstract security allocation rather than physical escort units; the enemy AI does not yet generate interdiction or raids dynamically. Retreats pause in intermediate sectors that lack supply access. Territory capture/occupation, frontage, entrenchment, artillery, reserves, combined arms, flanking and encirclement remain future combat work. Autonomous city populations, full industrial economy, diplomacy and AI remain unimplemented. The formations and network fixtures use presentation-only anchors over the modern Europe atlas; they are not historical deployments, actual province centroids or political borders. The current operation plans are command records, not an executing operational AI. No dated historical ownership is assigned.

## Requirements

- Node.js 22.12.0 or newer
- npm

## Commands

```sh
npm ci
npm run dev
npm test
npm run build
npm audit --audit-level=high
```

`node scripts/build-geodata.mjs` rebuilds the physical map data. The province asset is regenerated with `node scripts/build-provinces.mjs`. Fonts: Old Standard TT (SIL OFL 1.1).
