# HANDOFF — Project Frontline

Updated: 2026-12-25

## Correct working base

- Repository: `foldedchaircmd/project-frontline`
- Gameplay foundation: `frontline/low-countries-province-core`
- Foundation SHA: `3cef5cf3568ad9bb11cb30b75438de0da2e649a2`
- Current review branch: `review/frontline-living-world-current-20261225`
- Draft review: PR #11
- Do not modify `main`, `engine/openfront-foundation`, `frontline/low-countries-province-core`, or PR #7.

The earlier candidate `review/frontline-living-world-candidate-20261225` was based on the old standalone map project. It remains a recovery reference only and must not be used as the gameplay base.

## Preserved gameplay foundation

This review branch descends from the published gameplay foundation. It preserves the OpenFront engine tree, the province shading fix, Low Countries geography/scenario files, projection helpers, Frontline world model, existing overlay controller and geography/regiment tests.

The regiment system is still a domain-model prototype. The client-side selection, commands, information panels and visible movement loop are not verified as playable.

## Recovered simulation source

### Milestone 1 — living settlements and economy

- `packages/frontline/src/living/Types.ts`
- `packages/frontline/src/living/Buildings.ts`
- `packages/frontline/src/living/Economy.ts`
- `packages/frontline/src/living/World.ts`

The source defines settlement/resource state, a building catalogue, prosperity factors, production/upkeep, population growth, migration, development policies and a Low Countries settlement/network setup.

### Pixel-grid sprite catalogue

- `packages/frontline/src/sprites/FrontlineSprites.ts`
- `tests/core/frontline/FrontlineSprites.test.ts`

The catalogue defines compact ASCII pixel-grid unit poses, building sprites, development-tier markers and animated truck/train frames. The tests verify sprite data and frame selection. There is no verified in-game sprite renderer or animated game entity integration yet.

### Milestone 2 — logistics and supply

- `packages/frontline/src/living/Logistics.ts`
- `packages/frontline/src/living/Integration.ts`
- `packages/frontline/src/living/Snapshot.ts`

These modules define weighted route selection, depots/stockpiles, shipments, disruption/rerouting, regiment supply consumption, a unified simulation-tick helper and render snapshot data. They are not yet wired into the running game lifecycle or visible map layer.

## Correctness fixes and focused regression coverage

The review branch includes corrections for:

- Malformed nested resource-stock initialization.
- Unused imports and helpers identified by Oxlint.
- Regiment supply consumption across carried supplies, depot stock and settlement stock without overdraw or negative balances.
- Shipment accounting: cargo leaves the source at dispatch, remains in transit, and is credited to the destination depot on arrival rather than appearing early or twice.
- Rerouted shipments reset their route progress and index.
- Supply source selection is restricted to the depot's nation.
- Route selection uses edge distance (deterministic Dijkstra) rather than fewest-edge breadth-first search.
- Population migration applies balanced resident transfers, conserving the total population across connected settlements.
- Construction costs are committed once when a project is queued and are not charged again every month.

Focused tests have been added for supply consumption, shipment dispatch/delivery, rerouting, national supply sourcing, weighted path selection, population conservation, construction resource reservation and sprite data.

## Verification status

- An earlier CI snapshot passed TypeScript/build, Oxlint, all test shards and generated-map validation, but failed Oxfmt on three transferred source files. Subsequent formatting/import-order corrections were applied.
- A later CI attempt identified a missing test import; the import was fixed.
- PR #11 CI must not be treated as verification of commits added after its head SHA. The current review head needs its own fresh CI result.
- Do not claim tests, typecheck, lint or formatting passed on the current head until the current run reports success.
- No browser gameplay verification has been performed for the living-world systems.

## Known incomplete / still requiring work

- The living-world simulation is not yet integrated into the authoritative Frontline game lifecycle.
- Recruitment and regiments are not yet connected to settlement manpower/equipment state in one authoritative runtime.
- The settlement, building, unit and logistics snapshot data is not yet rendered by a working in-game renderer.
- The sprite catalogue is not a sprite renderer; no in-game pixel-art units, buildings or moving convoy animations have been visually verified.
- Supply shipments have no complete network-capacity allocation/congestion model. Route edge capacity/usage is not yet fully enforced.
- Civilian trade still needs a genuine bilateral resource-transfer implementation. The existing neighbour trade logic is not yet a fully conserved market simulation.
- Browser gameplay, save/load, and actual visible shipment delivery remain unverified.

## Next steps — keep scope narrow

1. Run CI on the newest review head. Fix only concrete failures.
2. Add focused tests and implement bilateral, resource-conserving trade before claiming autonomous commerce is functional.
3. Add integration tests for production → warehouse/depot → shipment → regiment supply.
4. Connect the living world to the actual Frontline simulation lifecycle without duplicating authoritative state.
5. Connect settlement selection, recruitment, regiment supply and snapshots to that same state.
6. Implement the in-game renderer for actual settlement buildings, units and physical supply convoys.
7. Launch the real browser game and test the player-facing loop. Clearly separate browser-verified behavior from unit-tested modules.

## Engineering rules

- Test the specific behavior first. Confirm the test fails for the expected reason, implement the smallest fix, then rerun it.
- Use the repository's real TypeScript typecheck, Oxlint and Oxfmt commands.
- Keep checks focused; do not repeat broad suites without a reason.
- Never claim browser verification unless the game was launched and the interaction was actually performed.
- Never mark a milestone complete while its required player-facing loop remains unfinished.
