# HANDOFF (2026-12-25)

## Branch

Patch applies on `frontline/low-countries-province-core` (c11af0b), based on `engine/openfront-foundation`.

## Done this session

- Removed the translucent country fill that shaded the middle of the Benelux map; ownership now shows as a coloured edge band.
- Overlay is no longer discarded when `setMapLayers` runs.
- Local verification reported: 9/9 Frontline tests and `tsc --noEmit` pass (Node 24.24, npm 12.1).
- NOT visually verified in a browser; the cause was inferred from code and still needs confirmation on the user's GPU/browser.

## Current state

- `packages/frontline/src/FrontlineWorld.ts` has regiments, move orders, ticks and front contacts, with tests.
- The client does not yet use that world model for interactive gameplay; the three map markers remain hard-coded drawings.
- Combat and supply are not implemented.

## Next objective

Connect Frontline regiment state to the client: draw actual regiments from `createLowCountriesWorld()`, click to select, click a province to call `issueMoveOrder`, and advance movement with `advanceFrontlineTick`.
