# Project Frontline

An original, historically grounded strategy game inspired by accessible, browser-based territorial RTS design. Set in the 1914–1945 era, its intended focus is operational planning, fronts, logistics, combined arms, cities and public morale.

## Current state

The app shows a pan-and-zoom physical map of western and central Europe, built from Natural Earth 1:10m data, with a regional-zoom layer of modern Natural Earth Admin-1 boundaries. A fixed-step simulation clock now exists in the domain layer, with pause and 1×/2×/4× speed states. The initial simulation state owns this clock.

This is still a foundation, not a playable game: the app does not yet run a world simulation or display formations, movement orders, combat, supply, city development or AI. No dated historical ownership is assigned. The 12-province test theatre remains invented fixture data, not historical scenario content.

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
