# Project Frontline

A historically grounded strategy game set in the 1914–1945 era. The intended focus is operational planning, fronts, logistics, combined arms, cities and public morale.

## Current state

The app shows a pan and zoom physical map of western and central Europe built from Natural Earth 1:10m data: coastlines, islands, rivers, lakes, mountain range names and surveyed peaks. It has no relief, land cover, provinces on the map, units, combat or AI. The 12-province test theatre remains invented fixture data.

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

`node scripts/build-geodata.mjs` rebuilds the map data. Fonts: Old Standard TT (SIL OFL 1.1).
