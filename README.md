# Project Frontline

An original, historically grounded strategy game inspired by accessible, browser-based territorial RTS design. Set in the 1914–1945 era, its intended focus is operational planning, fronts, logistics, combined arms, cities and public morale.

## Current state

The app shows a pan-and-zoom physical map of western and central Europe, built from Natural Earth 1:10m data: coastlines, islands, rivers, lakes, mountain range names and surveyed peaks. A regional-zoom province boundary layer uses modern Natural Earth Admin-1 geography. Province ownership helpers exist, but no dated historical ownership is assigned yet.

Relief, land cover, province selection, playable units, combat and AI are not implemented. The 12-province test theatre remains invented fixture data, not historical scenario content.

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
