# HANDOFF — Project Frontline

Updated: 2026-12-25

## Correct working base

- Repository: `foldedchaircmd/project-frontline`
- Gameplay foundation: `frontline/low-countries-province-core`
- Foundation SHA: `3cef5cf3568ad9bb11cb30b75438de0da2e649a2`
- Current development branch: `review/frontline-living-world-route-final-20261225`
- Current review: PR #17 (draft; current head CI pending)
- Do not modify `main`, `engine/openfront-foundation`, `frontline/low-countries-province-core`, or PR #7.

The earlier candidate `review/frontline-living-world-candidate-20261225` was based on the old standalone map project. It remains a recovery reference only and must not be used as the gameplay base.

## Preserved gameplay foundation

This work descends from the published gameplay foundation. It preserves the OpenFront engine tree, province shading fix, Low Countries geography/scenario files, projection helpers, Frontline world model, overlay controller and existing geography/regiment tests.

The existing regiment model supports deterministic friendly-province movement orders. In the live Benelux overlay, left-clicking a soldier marker selects that regiment and draws a gold selection frame. A real right-click on desktop, or a touch long-press on mobile, over a friendly province issues a movement order along the shortest friendly-controlled route. Invalid/unfriendly destinations are not consumed by the Frontline tool, so the normal radial menu still opens.

## Milestone 1 — living settlements and economy

- `packages/frontline/src/living/Types.ts`
- `packages/frontline/src/living/Buildings.ts`
- `packages/frontline/src/living/Economy.ts`
- `packages/frontline/src/living/World.ts`

The source defines settlement/resource state, a 21-entry building catalogue, production/upkeep, natural population growth, domestic migration, development policies and a Low Countries settlement/transport-network setup.

The monthly economic tick applies bilateral food-for-materials trades across connected, non-disrupted links between settlements in the same nation. Both sides' food and material inventories update in one transaction; realized trade volume contributes to prosperity. Food-stock and resource-food accounting are synchronized during population consumption, building upkeep and trade.

Construction resources are reserved once when a project starts. Paused projects retain their committed stock and remaining months without advancing.

## Milestone 2 — logistics and supply

- `packages/frontline/src/living/Logistics.ts`
- `packages/frontline/src/living/Integration.ts`
- `packages/frontline/src/living/Snapshot.ts`

The modules define weighted deterministic routing, separate road and rail edges, depots/stockpiles, shipment planning, disruption/rerouting, regiment supply consumption, a unified simulation-tick helper and render snapshot data.

Road links exist across scenario province adjacencies. Rail links are separate, higher-capacity edges where both provinces are marked rail-connected. Route selection is mode-specific.

Convoys move by projected map distance per logistics tick. Each shipment stores its current route leg and progress on that leg, plus distance-weighted progress over the complete route. The snapshot positions convoys between the current leg's province nodes rather than drawing an origin-to-destination chord. Disrupted shipments are automatically rerouted on the next living-world tick with progress reset.

Cargo leaves its remote source at dispatch and is credited to the destination depot only at arrival. If a depot and settlement share a province, resources transfer locally instead of creating a one-node convoy. Regiment consumption draws from carried supplies, local depot and settlement stock without overdraw or negative balances.

## Pixel-art source and renderer

- `packages/frontline/src/sprites/FrontlineSprites.ts`
- `packages/frontline/src/sprites/FrontlineSpriteRenderer.ts`
- `tests/core/frontline/FrontlineSprites.test.ts`
- `tests/core/frontline/FrontlineSpriteRenderer.test.ts`

The catalogue defines compact ASCII pixel-grid soldier poses, building sprites, tier markers, trucks and trains. The DOM-free renderer draws only units/buildings/convoys present in the authoritative render snapshot as crisp opaque pixel rectangles. Sprite-data and renderer tests are included.

## Live game integration

`src/client/controllers/FrontlineProvinceOverlayController.ts` is registered in `src/client/hud/GameRenderer.ts` for the Benelux map. It creates the Frontline regiment world and living world, advances the regiment and logistics/economy simulations on each game tick (10 Hz), builds a render snapshot and draws province borders, settlement buildings, regiments and convoys into the Frontline overlay.

The full-map visual refresh is throttled to 5 Hz independently of the 10 Hz simulation. Primary and secondary map-click events are explicit and consumable: only a unit-marker click or a valid selected-regiment secondary click (right-click or touch long-press) is intercepted; ordinary clicks preserve the existing radial-menu flow. Build placement, suppressed touch taps, spawn phase and existing warship selection are kept separate. Bitmap creation is guarded by a revision token; stale bitmaps are closed, the previous accepted bitmap is closed after upload, and the controller clears/releases its bitmap on disposal.

The GPU overlay pass now updates its existing texture in place for same-size frames. It no longer recreates the shader program, vertex array and texture on every visual refresh. It rebuilds the pass only for initial creation or a dimension change. The normal MapRenderer context-restoration path still recreates the pass from its retained bitmap.

## Regression coverage and correctness fixes

Focused tests cover:

- Regiment supply consumption across carried, depot and settlement stock, including shortages.
- Shipment dispatch, route-distance travel, intermediate-province snapshot position, arrival and depot credit.
- Automatic rerouting after route disruption and national stock-source restrictions.
- Direct local depot replenishment without a one-node shipment.
- Weighted route selection and road/rail separation.
- Conserved population migration, national boundaries and disrupted links.
- Construction cost reservation and paused-project behavior.
- Bilateral trade conservation, national/disruption restrictions and trade-driven prosperity.
- Pixel sprite definitions, animation frames, snapshot rendering and in-place GPU texture update behavior.
- Explicit primary/secondary map-click event ordering, consumption and preservation of unhandled radial-menu behavior.
- Native/scaled inverse Benelux projection round-trips.

## Verification status

- An earlier source snapshot passed repository build/typecheck, Oxlint, Oxfmt, all test shards and generated-map validation.
- The route-distance convoy test previously caught a floating-point residue at a province boundary. The movement code now clamps residual distance at leg transitions; current-head CI must confirm the fix.
- A fresh full Actions run is queued for PR #17's latest head. Do not treat older run results as verification of the current head.
- No browser session or in-game visual interaction has been verified. Treat the integrated overlay and command path as code-integrated only after current CI passes; browser rendering, camera alignment, marker hit boxes, route order behavior, animation quality and runtime performance still need a real game session.

## Known incomplete work

- Regiment selection and friendly-province movement commands are wired into the live overlay, but there is no route preview, movement confirmation panel or invalid-order feedback.
- Recruitment is not yet connected to settlement manpower/equipment as an authoritative production process.
- Settlement/building/convoy information panels and player development controls are incomplete.
- Shared transport capacity/congestion reservation across civilian and military traffic is not fully enforced.
- Civilian trade is a narrow food-for-materials barter slice, not a broad multi-resource market or independent civilian shipment system.
- Save/load and browser gameplay are unverified.
- The visual refresh is throttled and GPU texture reuse is implemented, but real-device CPU/GPU profiling is still required.

## Next steps

1. Verify the current PR #17 head with the complete CI suite; fix only concrete failures.
2. Browser-check the Benelux map: overlay alignment, GPU context restoration, sprite legibility, convoy movement and disposal across game close/reopen.
3. Add player controls for selecting regiments, issuing friendly-province movement orders and viewing supply condition/routes.
4. Connect recruitment and replacement flows to settlement manpower, equipment and production.
5. Add the remaining shared transport-capacity model and expand civilian trade only when tested as resource-conserving.

## Engineering rules

- Test the specific behavior first. Confirm the test fails for the expected reason, implement the smallest fix, then rerun it.
- Use the repository's actual TypeScript typecheck/build, Oxlint and Oxfmt commands.
- Keep tests focused; do not repeat broad suites without a reason.
- Never claim browser verification unless the game was launched and the interaction was actually performed.
- Never mark a milestone complete while its required player-facing loop remains unfinished.
