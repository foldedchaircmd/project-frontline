# HANDOFF — Project Frontline

Updated: 2026-12-25

## Correct working base

- Repository: `foldedchaircmd/project-frontline`
- Gameplay foundation: `frontline/low-countries-province-core`
- Foundation SHA: `3cef5cf3568ad9bb11cb30b75438de0da2e649a2`
- Current review branch: `review/frontline-living-world-current-20261225`
- Protected review constraints: do not modify `main`, `engine/openfront-foundation`, `frontline/low-countries-province-core`, or PR #7.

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

The economic tick now applies bilateral food-for-materials trades across connected, non-disrupted links between settlements in the same nation. Both sides' food and material inventories are updated in one transaction. Actual trade volume feeds the settlement's trade prosperity factor. Food-stock and resource-food accounting are kept in sync during population consumption, building upkeep and trade.

### Pixel-grid sprite catalogue

- `packages/frontline/src/sprites/FrontlineSprites.ts`
- `tests/core/frontline/FrontlineSprites.test.ts`

The catalogue defines compact ASCII pixel-grid unit poses, building sprites, development-tier markers and animated truck/train frames. Tests verify sprite definitions and frame selection. This is sprite data, not an in-game renderer: no visible units, buildings or convoy animations have been browser-verified.

### Milestone 2 — logistics and supply

- `packages/frontline/src/living/Logistics.ts`
- `packages/frontline/src/living/Integration.ts`
- `packages/frontline/src/living/Snapshot.ts`

The modules define weighted deterministic route selection, separate road and rail edge types, depots/stockpiles, shipment planning, disruption/rerouting, regiment supply consumption, a unified simulation-tick helper and render snapshot data.

Road links exist across the scenario's province adjacencies. Rail links are represented as separate higher-capacity edges where both provinces are marked rail-connected. Route selection is mode-specific.

## Correctness fixes and focused regression coverage

The review branch includes corrections for:

- Malformed nested resource-stock initialization and unused imports/helpers.
- Regiment supply consumption across carried supplies, depot stock and settlement stock without overdraw or negative balances.
- Shipment accounting: cargo leaves its source at dispatch, remains in transit, and is credited to the destination depot on arrival rather than appearing early or twice.
- Rerouted shipments reset route progress and index.
- Military supply sources are restricted to the depot's nation.
- Route selection uses edge distance (deterministic Dijkstra), not fewest-edge breadth-first search.
- Road and rail route searches use only matching edge modes.
- Population migration is a balanced transfer between connected settlements, is capped to a small monthly outflow, respects disrupted links and remains within national borders.
- Construction costs are committed once when projects are queued and are not charged again each month.
- Bilateral civilian trade updates both sides' food/material stocks and is restricted to same-nation, non-disrupted links.
- Realized trade activity contributes to prosperity, while the wellbeing cap limits prosperity when food, work, housing or security are inadequate.

Focused tests in `tests/core/frontline/LivingWorld.test.ts` cover supply consumption and shortages, shipment dispatch/delivery, rerouting, national supply sourcing, weighted route choice, road/rail separation, population conservation and boundaries, construction resource reservation, bilateral trade conservation, trade prosperity, and trade restrictions. Sprite definition tests remain in `FrontlineSprites.test.ts`.

## Verification status

- Earlier snapshots of this work passed TypeScript/build, Oxlint, test shards and generated-map validation, but failed Oxfmt on transferred files. Later formatting changes have been applied.
- Earlier CI attempts also identified a missing import and a duplicate legacy monthly economy function; those source defects have since been corrected.
- The current branch head still requires a fresh CI run. Do not infer current test, typecheck, lint or format success from older commit runs.
- No browser gameplay verification has been performed for the living-world systems.

## Known incomplete / still requiring work

- The living-world simulation is not yet integrated into the authoritative Frontline game lifecycle.
- Recruitment and regiments are not yet connected to settlement manpower/equipment in one authoritative runtime.
- The settlement, building, unit and logistics snapshot data is not yet rendered by a working in-game renderer.
- The sprite catalogue is not a sprite renderer; no in-game pixel-art soldiers, settlement buildings, trucks or trains have been visually verified.
- Transport edge capacity/usage is represented in the model, but shared congestion and robust capacity reservation across civilian and military traffic are not fully implemented.
- Civilian trade currently has a narrow food-for-materials barter slice; it is not yet a broad market for all resource types, nor does it have independent civilian transport shipments.
- Save/load, browser gameplay and visible shipment delivery remain unverified.

## Next steps — keep scope narrow

1. Run the repository's actual CI on the latest review head; fix only concrete failures.
2. Add integration tests for production → warehouse/depot → shipment → regiment supply.
3. Connect the living world to the actual Frontline simulation lifecycle without duplicating authoritative state.
4. Connect settlement selection, recruitment, regiment supply and snapshots to that same state.
5. Implement in-game rendering for actual settlement buildings, units and physical supply convoys.
6. Launch the real browser game and verify player-facing interactions. Clearly separate browser-verified behavior from unit-tested modules.

## Engineering rules

- Test the specific behavior first. Confirm the test fails for the expected reason, implement the smallest fix, then rerun it.
- Use the repository's real TypeScript typecheck, Oxlint and Oxfmt commands.
- Keep checks focused; do not repeat broad suites without a reason.
- Never claim browser verification unless the game was launched and the interaction was actually performed.
- Never mark a milestone complete while its required player-facing loop remains unfinished.
