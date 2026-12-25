# HANDOFF — Project Frontline

Updated: 2026-12-25

## Correct working base

- Repository: `foldedchaircmd/project-frontline`
- Gameplay foundation: `frontline/low-countries-province-core`
- Foundation SHA: `3cef5cf3568ad9bb11cb30b75438de0da2e649a2`
- Current development branch: `review/frontline-living-world-route-final-20261225`
- Current review snapshot: to be published after focused integration checks
- Do not modify `main`, `engine/openfront-foundation`, `frontline/low-countries-province-core`, or PR #7.

The earlier candidate `review/frontline-living-world-candidate-20261225` was based on the old standalone map project. It remains a recovery reference only and must not be used as the gameplay base.

## Preserved gameplay foundation

This work descends from the published gameplay foundation. It preserves the OpenFront engine tree, province shading fix, Low Countries geography/scenario files, projection helpers, Frontline world model, overlay controller and existing geography/regiment tests.

The regiment system is still a domain-model prototype. Client-side selection, commands, information panels and visible movement are not yet verified as a playable browser loop.

## Recovered simulation source

### Milestone 1 — living settlements and economy

- `packages/frontline/src/living/Types.ts`
- `packages/frontline/src/living/Buildings.ts`
- `packages/frontline/src/living/Economy.ts`
- `packages/frontline/src/living/World.ts`

The source defines settlement/resource state, a building catalogue, prosperity factors, production/upkeep, natural population growth, domestic migration, development policies and a Low Countries settlement/transport-network setup.

The monthly economic tick applies bilateral food-for-materials trades across connected, non-disrupted links between settlements in the same nation. Both sides' food and material inventories are updated in one transaction. Realized trade volume contributes to the settlement's trade prosperity factor. Food-stock and resource-food accounting are synchronized during population consumption, building upkeep and trade.

### Pixel-grid sprite catalogue and renderer

- `packages/frontline/src/sprites/FrontlineSprites.ts`
- `packages/frontline/src/sprites/FrontlineSpriteRenderer.ts`
- `tests/core/frontline/FrontlineSprites.test.ts`
- `tests/core/frontline/FrontlineSpriteRenderer.test.ts`

The catalogue defines compact ASCII pixel-grid unit poses, building sprites, development-tier markers and animated truck/train frames. The pure renderer draws opaque cells as crisp rectangles and renders only the buildings, regiments and convoys present in the authoritative render snapshot. Renderer unit tests use a recording canvas context. In-game visual quality and pixel scale still require browser/GPU verification.

### Milestone 2 — military logistics

- `packages/frontline/src/living/Logistics.ts`
- `packages/frontline/src/living/Integration.ts`
- `packages/frontline/src/living/Snapshot.ts`

The modules define weighted deterministic route selection, separate road and rail edge types, depots/stockpiles, shipment planning, disruption/rerouting, regiment supply consumption, a unified simulation-tick helper and render snapshot data.

Road links exist across scenario province adjacencies. Rail links are separate higher-capacity edges where both provinces are marked rail-connected. Route selection is mode-specific.

Convoys advance by a fixed map distance per logistics tick. Each shipment stores its current route leg and progress along that leg, plus distance-weighted progress for the full journey. The render snapshot places vehicles between the current leg's province nodes instead of drawing a straight line between settlements. Regiments without a settlement in their province use the network node's position. Disrupted shipments are automatically offered an alternate route on the next living-world tick, with progress reset to the start of the new route.

When a depot and its settlement share a province, local stock is transferred directly into the depot. It must not create a one-node shipment that can never move.

### Client overlay integration

`src/client/controllers/FrontlineProvinceOverlayController.ts` now owns the Benelux-only runtime slice. It creates the scenario's Frontline and living-world state, advances both from the existing 10 Hz controller tick, carries regiment supply state between ticks, builds one authoritative render snapshot, and draws province borders plus settlement buildings, regiments and convoys into the existing Frontline overlay. Rendering uses nearest-neighbour-style pixel rectangles and asynchronously replaces the overlay bitmap while closing stale images.

This is a runtime simulation/render integration, not yet a complete player-facing gameplay loop. Regiments are not yet selectable or orderable through the browser UI, settlement panels and recruitment controls are not yet wired, and no browser session has verified the visual result.

## Correctness fixes and focused regression coverage

The source includes corrections for:

- Malformed resource initialization and unused imports/helpers.
- Regiment supply consumption across carried supplies, depot stock and settlement stock without overdraw or negative balances.
- Shipment accounting: cargo leaves its source at dispatch, remains in transit, and is credited to the destination depot on arrival.
- Route-distance convoy movement, per-leg progress and route-aware render snapshots.
- Automatic rerouting of disrupted shipments during the living-world tick.
- Direct local depot replenishment for co-located settlement stock.
- End-to-end test covers remote settlement stock, convoy transit, depot receipt and regiment consumption.
- Paused construction projects retain committed costs and remaining time until resumed.
- Military supply sources restricted to the depot's nation.
- Weighted deterministic Dijkstra routing rather than fewest-edge breadth-first search.
- Road and rail route searches restricted to matching edge modes.
- Population migration as a balanced transfer between connected settlements, capped to a small monthly outflow, respecting disrupted links and national borders.
- Construction costs committed once when projects are queued.
- Bilateral civilian food-for-materials trade that updates both inventories and only uses same-nation, non-disrupted links.
- Realized trade contributing to prosperity, with wellbeing constraints on the prosperity calculation.

Focused tests in `tests/core/frontline/LivingWorld.test.ts` cover supply consumption/shortages, shipment dispatch/delivery, route-distance movement and intermediate-leg rendering, automatic rerouting, local depot replenishment, paused construction, end-to-end regiment resupply, national supply sourcing, weighted routing, road/rail separation, migration conservation/boundaries, construction cost reservation, bilateral trade conservation and trade restrictions/prosperity. Sprite definition tests remain in `FrontlineSprites.test.ts`.

## Verification status

- The previous source snapshot passed the complete repository CI: TypeScript/package typecheck and production build, Oxlint, Oxfmt, all three test shards and generated-map validation.
- Route-distance movement, automatic rerouting, and direct local depot replenishment have since been changed/added. Their test results must be checked on the fresh PR head; do not reuse the earlier green CI result for these newest changes.
- The temporary formatter diagnostic has been removed; the repository CI workflow is restored to the gameplay foundation's version.
- No browser gameplay verification has been performed for the living-world systems.

## Known incomplete / still requiring work

- The living-world tick and snapshot renderer are now connected to the Benelux Frontline overlay controller, but the actual browser/GPU presentation has not been verified.
- Recruitment and regiments are not yet connected to settlement manpower/equipment in one authoritative player-controlled loop.
- Regiments are not yet selectable/orderable through browser controls, and settlement information/recruitment UI is not yet connected.
- Pixel-grid units, settlement buildings and trucks/trains are drawn by the overlay renderer in code, but their in-game visual quality, map alignment and animation cadence have not been browser-verified.
- Transport capacity/usage exists in the model, but shared congestion and reservation across civilian and military traffic are not fully enforced.
- Civilian trade is a narrow food-for-materials barter slice, not a broad market or independent civilian shipment system.
- Save/load, browser gameplay and visible shipment delivery remain unverified.

## Next steps — keep scope narrow

1. Verify current CI on the newest review head and fix only concrete failures.
2. Add an integration test covering production → depot → shipment → regiment supply across the unified living-world tick.
3. Connect click selection, move/hold/defend/cancel orders and the regiment information panel to the authoritative Frontline state.
4. Connect settlement selection, manpower/equipment-based recruitment and the settlement panel to the same authoritative living world.
5. Browser-verify the existing overlay: borders, small pixel soldiers, settlement buildings, trucks/trains following routes, map-layer reload, zoom and resize.
6. Add the actual player-facing City → Recruitment → Army → Orders loop. Do not expand into diplomacy, ships, aircraft or combined arms until this loop works.

## Engineering rules

- Test the specific behavior first. Confirm the test fails for the expected reason, implement the smallest fix, then rerun it.
- Use the repository's actual TypeScript typecheck, Oxlint and Oxfmt commands.
- Keep tests focused; do not repeat broad suites without a reason.
- Never claim browser verification unless the game was launched and the interaction was actually performed.
- Never mark a milestone complete while its required player-facing loop remains unfinished.
