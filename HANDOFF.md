# HANDOFF — Project Frontline

Updated: 2026-12-25

## Correct working base

- Repository: `foldedchaircmd/project-frontline`
- Gameplay foundation: `frontline/low-countries-province-core`
- Foundation SHA: `3cef5cf3568ad9bb11cb30b75438de0da2e649a2`
- Current development branch: `review/frontline-living-world-route-final-20261225`
- Do not modify `main`, `engine/openfront-foundation`, `frontline/low-countries-province-core`, or PR #7.

The old standalone review candidate is recovery material only. All current work is based directly on the real OpenFront gameplay foundation and preserves the province shading fix.

## Living-world simulation

### Milestone 1 — settlements and economy

- `packages/frontline/src/living/Types.ts`
- `packages/frontline/src/living/Buildings.ts`
- `packages/frontline/src/living/Economy.ts`
- `packages/frontline/src/living/World.ts`

Includes settlement/resource domain state, a 21-entry building catalogue, Low Countries settlement seeds, production/upkeep, food security, prosperity/development, natural population growth, conserved domestic migration, and a limited bilateral food-for-materials trade slice. Realized trade contributes to prosperity. Construction costs are reserved once when projects are queued and are not charged each month.

### Milestone 2 — logistics and supply

- `packages/frontline/src/living/Logistics.ts`
- `packages/frontline/src/living/Integration.ts`
- `packages/frontline/src/living/Snapshot.ts`

Includes weighted deterministic road/rail routing, mode-specific route selection, depots and stockpiles, supply planning, route-distance shipment movement, per-province-leg convoy progress, arrival-only cargo delivery, disruption/rerouting and regiment supply consumption. Convoys automatically attempt rerouting on the next living-world tick. Supply consumption preserves resource conservation across carried, depot and settlement stocks.

## Pixel art and renderer

- `packages/frontline/src/sprites/FrontlineSprites.ts`
- `packages/frontline/src/sprites/FrontlineSpriteRenderer.ts`
- `tests/core/frontline/FrontlineSprites.test.ts`
- `tests/core/frontline/FrontlineSpriteRenderer.test.ts`

Small ASCII pixel-grid sprites define unit poses, buildings, settlement tier markers, trucks and trains. The pure renderer draws crisp pixel rectangles and renders settlement inventories, units, convoys and the selected formation's planned province route from a single snapshot. Unit tests cover sprite frame selection, rendered pixels and route markers.

## Runtime integration

`src/client/controllers/FrontlineProvinceOverlayController.ts` owns the Benelux-only runtime slice. It creates the scenario's Frontline and living-world state, advances regiment movement and living-world logistics/economy from the existing controller tick, carries regiment supply state between ticks, builds one authoritative render snapshot and draws province borders, settlement building inventories, units and convoys into the existing overlay. Overlay bitmap replacement is asynchronous and stale bitmaps are closed safely.

The controller now also uses dedicated primary- and secondary-map-click events and camera-aware screen-to-map conversion. Regiments can be selected; the formation panel displays personnel, organization, readiness, location, order and supply condition. Move mode must be explicitly activated before a secondary-click destination is accepted. Hold, Defend and Cancel commands update the authoritative regiment order. A selected marching regiment's route is drawn as compact map markers.

## Verification status

The earlier runtime-only revision passed the full repository CI (TypeScript/package typecheck, production build, Oxlint, Oxfmt, three test shards and generated-map validation). Subsequent changes added the formation panel, command wiring, order tests and visible route markers. They must be checked on the new review head; do not reuse old passing status for the new code.

No actual browser/GPU session has verified the visual result or player interactions in this revision. Do not claim browser verification.

## Still incomplete

- Settlement inspection panel and actual manpower/equipment recruitment UI are not yet connected to the authoritative living world.
- The selected regiment panel is connected in code, but map click selection and movement still need browser interaction verification.
- Combat engagement and enemy province orders are not implemented as a playable battlefield.
- Transport capacity reservations, shared civilian/military congestion, broad civilian markets, save/load and national-level policy UI remain incomplete.
- Browser/GPU presentation quality, map alignment under camera zoom/pan, overlay reload and resize behavior have not been browser-verified.

## Immediate next steps

1. Run the standard repository CI on the latest review head. Fix only concrete typecheck, lint, format or test failures.
2. Add focused regression tests for the new regiment panel command wiring and ensure right-click is ignored outside Move mode.
3. Build a settlement information/recruitment panel using the same authoritative settlement state. Recruitment must reserve manpower and equipment, take time and create a real regiment at the recruiting settlement.
4. Launch the game in a real browser and verify: select regiment, inspect its panel, enter Move mode, issue a friendly-province order, see the route, observe movement, cancel/replace, Hold, Defend, inspect a city and recruit a new formation.
5. Verify the pixel-art overlay on the actual map at multiple zoom levels and after map-layer reload/resize. Keep the sprites tiny, chunky and readable at strategic scale.

## Engineering rules

- Test the specific behavior first. Confirm the test fails for the expected reason, implement the smallest complete change, then rerun it.
- Use the repository's real TypeScript typecheck, Oxlint and Oxfmt commands.
- Keep checks focused; do not repeatedly run broad suites without a reason.
- Never claim browser verification unless the game was actually launched and interactions performed.
- Never call a milestone complete while player-facing acceptance requirements remain unfinished.
