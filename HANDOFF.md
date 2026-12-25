# HANDOFF — Project Frontline

Updated: 2026-12-25

## Correct working base

- Repository: `foldedchaircmd/project-frontline`
- Gameplay foundation: `frontline/low-countries-province-core`
- Foundation SHA: `3cef5cf3568ad9bb11cb30b75438de0da2e649a2`
- Current review branch: `review/frontline-living-world-checks-20261225`
- Current review: PR #16 (draft)
- Do not modify `main`, `engine/openfront-foundation`, `frontline/low-countries-province-core`, or PR #7.

The earlier candidate `review/frontline-living-world-candidate-20261225` was based on the old standalone map project. It remains a recovery reference only and must not be used as the gameplay base.

## Preserved gameplay foundation

This review branch descends from the published gameplay foundation. It preserves the OpenFront engine tree, province shading fix, Low Countries geography/scenario files, projection helpers, Frontline world model, overlay controller and existing geography/regiment tests.

The regiment system is still a domain-model prototype. Client-side selection, commands, information panels and visible movement are not yet verified as a playable browser loop.

## Recovered simulation source

### Milestone 1 — living settlements and economy

- `packages/frontline/src/living/Types.ts`
- `packages/frontline/src/living/Buildings.ts`
- `packages/frontline/src/living/Economy.ts`
- `packages/frontline/src/living/World.ts`

The source defines settlement/resource state, a building catalogue, prosperity factors, production/upkeep, natural population growth, domestic migration, development policies and a Low Countries settlement/transport-network setup.

The monthly economic tick applies bilateral food-for-materials trades across connected, non-disrupted links between settlements in the same nation. Both sides' food and material inventories are updated in one transaction. Realized trade volume contributes to the settlement's trade prosperity factor. Food-stock and resource-food accounting are kept synchronized during population consumption, building upkeep and trade.

### Pixel-grid sprite catalogue

- `packages/frontline/src/sprites/FrontlineSprites.ts`
- `tests/core/frontline/FrontlineSprites.test.ts`

The catalogue defines compact ASCII pixel-grid unit poses, building sprites, development-tier markers and animated truck/train frames. Tests verify sprite definitions and frame selection. This is sprite data, not an in-game renderer: no visible units, buildings or convoy animations have been browser-verified.

### Milestone 2 — logistics and supply

- `packages/frontline/src/living/Logistics.ts`
- `packages/frontline/src/living/Integration.ts`
- `packages/frontline/src/living/Snapshot.ts`

The modules define weighted deterministic route selection, separate road and rail edge types, depots/stockpiles, shipment planning, disruption/rerouting, regiment supply consumption, a unified simulation-tick helper and render snapshot data.

Road links exist across scenario province adjacencies. Rail links are represented as separate higher-capacity edges where both provinces are marked rail-connected. Route selection is mode-specific.

Convoys now advance by a fixed map distance per logistics tick. Each shipment stores its current route leg and progress along that leg, plus distance-weighted progress for the full journey. The render snapshot places the convoy between the current leg's province nodes, rather than drawing a straight line between the origin and destination settlements. The same network node coordinates are used to position regiments in provinces without settlements. Disrupted shipments are automatically offered an alternate route on the next living-world tick; rerouting resets progress to the beginning of the new route.

## Correctness fixes and focused regression coverage

The review branch includes corrections for:

- Malformed resource initialization and unused imports/helpers.
- Regiment supply consumption across carried supplies, depot stock and settlement stock without overdraw or negative balances.
- Shipment accounting: cargo leaves its source at dispatch, remains in transit, and is credited to the destination depot on arrival.
- Physical route-distance shipment progress, route-leg advancement and route-aware convoy snapshots.
- Automatic rerouting of disrupted shipments during the living-world tick.
- Military supply sources are restricted to the depot's nation.
- Route selection uses weighted deterministic Dijkstra rather than fewest-edge breadth-first search.
- Road and rail route searches use only matching edge modes.
- Population migration is a balanced transfer between connected settlements, is capped to a small monthly outflow, respects disrupted links and remains within national borders.
- Construction costs are committed once when projects are queued and are not charged again every month.
- Bilateral civilian trade updates both sides' food/material stocks and is restricted to same-nation, non-disrupted links.
- Realized trade contributes to prosperity, while a wellbeing cap limits prosperity when food, jobs, housing or security are inadequate.

Focused tests in `tests/core/frontline/LivingWorld.test.ts` cover supply consumption and shortages, shipment dispatch/delivery, route-distance convoy progress and intermediate-leg rendering, automatic rerouting, national supply sourcing, weighted routes, road/rail separation, population conservation and boundaries, construction resource reservation, bilateral trade conservation, trade restrictions and trade-driven prosperity. Sprite definition tests remain in `FrontlineSprites.test.ts`.

## Verification status

- The previous review snapshot passed the complete repository CI: TypeScript/package typecheck and production build, Oxlint, Oxfmt, all three test shards and generated-map validation.
- The route-distance movement and automatic-reroute changes have new focused regression tests. Their results must be checked on the current PR #16 head; don't reuse the earlier green status for the new code.
- No browser gameplay verification has been performed for the living-world systems.

## Known incomplete / still requiring work

- The living-world simulation is not yet integrated into the authoritative Frontline game lifecycle.
- Recruitment and regiments are not yet connected to settlement manpower/equipment in one authoritative runtime.
- The settlement, building, unit and logistics snapshot data is not yet rendered by a working in-game renderer.
- The sprite catalogue is not a sprite renderer; no in-game pixel-art soldiers, settlement buildings, trucks or trains have been visually verified.
- Transport capacity/usage is represented in the model, but shared congestion and capacity reservation across civilian and military traffic are not fully enforced.
- Civilian trade is currently a narrow food-for-materials barter slice; it is not a broad market for all resource types or an independent civilian shipment system.
- Save/load, browser gameplay and visible shipment delivery remain unverified.

## Next steps — keep scope narrow

1. Verify CI on the current PR #16 head and fix only concrete failures.
2. Add integration tests for production → warehouse/depot → shipment → regiment supply.
3. Connect the living world to the authoritative Frontline simulation lifecycle without duplicating state.
4. Connect settlement selection, recruitment, regiment supply and snapshots to that same state.
5. Implement in-game rendering for actual settlement buildings, units and physical supply convoys.
6. Launch the real browser game and verify player-facing interactions. Clearly separate browser-verified behavior from unit-tested modules.

## Engineering rules

- Test the specific behavior first. Confirm the test fails for the expected reason, implement the smallest fix, then rerun it.
- Use the repository's real TypeScript typecheck, Oxlint and Oxfmt commands.
- Keep tests focused; do not repeat broad suites without a reason.
- Never claim browser verification unless the game was launched and the interaction was actually performed.
- Never mark a milestone complete while its required player-facing loop remains unfinished.
