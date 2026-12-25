# HANDOFF — Project Frontline

Updated: 2026-12-25

## Correct working base

- Repository: `foldedchaircmd/project-frontline`
- Gameplay foundation: `frontline/low-countries-province-core`
- Foundation SHA: `3cef5cf3568ad9bb11cb30b75438de0da2e649a2`
- Review branch: `review/frontline-living-world-engine-base-20261225`
- Draft review: PR #8
- Do not modify `main`, `engine/openfront-foundation`, the gameplay foundation branch, or PR #7.

The earlier candidate at `review/frontline-living-world-candidate-20261225` was based on the standalone map project. It is retained as a recovery source only. Do not use it as the gameplay base.

## Preserved gameplay foundation

The review branch descends directly from the published gameplay foundation and retains its province shading fix, province geometry, Low Countries scenario, projection helpers, Frontline world model, overlay controller, and existing geography/regiment tests.

The existing regiment model is still a domain-model slice. The client-side gameplay loop (selection, commands, panels and visible movement) must be verified independently; don't infer browser functionality from the presence of the domain classes.

## Recovered living-world source

### Milestone 1 — settlements and economy

- `packages/frontline/src/living/Types.ts`
- `packages/frontline/src/living/Buildings.ts`
- `packages/frontline/src/living/Economy.ts`
- `packages/frontline/src/living/World.ts`

Includes settlement/resource types, a building catalogue, prosperity factors, population and migration updates, economic period advancement, and Low Countries settlement/network initialization.

### Shared pixel-grid assets

- `packages/frontline/src/sprites/FrontlineSprites.ts`
- `tests/core/frontline/FrontlineSprites.test.ts`

The catalogue defines small ASCII pixel-grid unit poses, building sprites, tier markers and animated truck/train frames. This verifies sprite data, not an in-game renderer. No claim of visible/animated game units is justified until rendering is connected and browser-checked.

### Milestone 2 — logistics and supply

- `packages/frontline/src/living/Logistics.ts`
- `packages/frontline/src/living/Integration.ts`
- `packages/frontline/src/living/Snapshot.ts`

Includes route planning, shipments, depot/settlement stockpiles, shipment advancement, regiment supply consumption and render snapshot data. These modules are not yet proven to run as part of the actual game loop.

## Corrections made during review

- Fixed malformed nested `setResource` initialization in `World.ts`.
- Removed unused imports/helpers identified by Oxlint.
- Corrected regiment supply consumption to spend carried stock, then depot stock, then settlement stock; partial shortages consume only what exists, and settlement food consumption updates its food stock.
- Added focused regression cases for split depot/settlement supply consumption and partial shortages.

These corrections still require a passing CI run on the current branch head. Do not report checks as passing based on an earlier commit.

## Verification status

- The first PR CI run failed on the malformed `World.ts` resource initializer. Its parser error also caused one source-scanning test to fail.
- A subsequent run reported a successful TypeScript/build job but still identified an unused helper and formatting differences. The helper was removed; formatting and all checks must be rerun against the latest branch head.
- The supply regression tests have been added but are not yet recorded as passing on the latest branch head.
- No browser gameplay verification has been performed for the living-world systems.
- No working settlement UI, live in-game settlement/building renderer, convoy renderer or visible supply route overlay has been verified.

## Next work — do this in order

1. Run CI on the latest review commit and fix only the concrete failures it reports.
2. Add focused tests for economy behavior that matters: prosperity weighting and wellbeing cap, production/consumption, migration conservation, construction eligibility/cost/progress, and tier stability.
3. Add focused logistics tests: route choice, capacity, shipment delivery, resource conservation, route disruption/rerouting, and shortages.
4. Integrate the authoritative living world into the actual Frontline simulation lifecycle without duplicating state in UI components.
5. Connect settlement selection, recruitment, regiment supply state and snapshot rendering to the same authoritative world.
6. Implement a real sprite renderer and connect settlements, units and moving convoys to map coordinates.
7. Launch the game and browser-verify the actual gameplay loop. Clearly separate browser-verified behavior from unit-tested modules.

## Engineering rules

- Test the specific behavior before changing it. Confirm the test fails for the expected reason, implement the smallest fix, then rerun it.
- Run the repository's actual TypeScript typecheck and Oxlint; include `oxfmt --check` and the relevant production build where applicable.
- Keep tests focused. Do not run broad suites repeatedly without a reason.
- Never claim browser verification unless the game was launched and the interaction was actually performed.
- Never mark a milestone complete while its required player-facing loop remains unfinished.
