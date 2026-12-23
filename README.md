# Project Frontline

An original, historically grounded strategy game inspired by accessible, browser-based territorial RTS design. Set in the 1914–1945 era, its intended focus is operational planning, fronts, logistics, combined arms, cities and public morale.

## Current state

The app shows a pan-and-zoom physical map of western and central Europe, built from Natural Earth 1:10m data, with a regional-zoom layer of modern Natural Earth Admin-1 boundaries. A fixed-step simulation clock and deterministic, versioned world-step runner now exist in the domain layer. The clock supports pause and 1×/2×/4× speed states; the runner applies one pure world update for each completed tick.

The map now displays three synthetic infantry formations as tiny, chunky pixel figures: two Western regiments and one Eastern regiment. They can be selected from the map or command strip, ordered to hold, or advanced through adjacent friendly test provinces. Marching positions interpolate between fixed simulation ticks; holding formations show a small sandbag cue. Pause and 1×/2×/4× controls are connected to the simulation clock.

The command layer supports drag-drawn defensive lines and offensive axes with multiple regiment assignments. After drawing a route, assign formations already occupying distinct friendly sectors; assignments display in route order and can be detached individually. A fallback line can be linked to a confirmed defensive front. The game records a deterministic friendly-territory withdrawal path from each selected regiment's current front sector to a distinct rear sector. The main-front assignment remains active; confirming the fallback does not execute a retreat.

This is the first map-connected command exercise, not the finished game or its intended map scale. The formations are test fixtures placed with presentation-only coordinates on the existing Europe atlas; those anchors are not historical deployments, actual province centroids or political borders. Automatic retreat or movement to fallback positions, attack execution, combat, supply, autonomous cities, population, policies, research, production, diplomacy and AI remain unimplemented. The current plans are command records, not an executing operational AI. No dated historical ownership is assigned.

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
