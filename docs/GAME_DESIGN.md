# Game design

The player commands a country and its war effort.

## Pillars

1. Strategy beats raw quantity: supply, terrain, flanks and preparation matter.
2. The front is the main instrument: draw lines and arrows; formations carry out the orders.
3. The AI plans and follows the player's rules, with no extra knowledge or resources.
4. Cities, population, morale and legitimacy limit what a country can sustain.
5. Combined arms and logistics matter.
6. The UI explains why an attack succeeds or fails.
7. Single-player first.

## Presentation standard

The game must feel deliberately designed and authored, not like a generic AI-generated dashboard or rushed prototype. Use a coherent visual language, purposeful iconography, disciplined typography and compact, task-specific interfaces. Avoid gratuitous gradients, glass effects, oversized rounded cards, decorative badges, emoji iconography, generic marketing copy and robotic explanations. Combat feedback must identify concrete causes in the simulation. Historical flavour must never reduce map or information readability.

## First playable scope

- One regional theatre, a small scenario-defined set of national factions and a limited number of terrain types.
- A few cities per faction (population, production, morale).
- Infantry, artillery and one period armoured unit.
- Pause and speed controls, road/rail supply, defensive line, offensive arrow.
- Combat from terrain, supply, entrenchment, readiness, morale and support.
- One AI that defends, reinforces, attacks weak points and withdraws.

Out of scope until this works: diplomacy, many factions, world map, large equipment rosters, multiplayer.

## First historical scenario

The selected first historical scenario is the Western Campaign beginning 10 May 1940. This approval concerns the scenario selection and date only. It does not approve a final playable roster, province ownership, historical border approximation or coalition model.

Keep Germany, France, Britain, Belgium, the Netherlands and Luxembourg as distinct national identities. National identity must not be collapsed into an alliance or coalition. Do not invent a major Luxembourg combat force.

## Visual direction

A geographical strategic map with animated pixel-art military formations. Infantry, tanks, artillery and aircraft should eventually be represented by formation sprites at appropriate zoom levels. These sprites are presentation only: they illustrate simulation entities and do not determine movement, combat, strength or ownership.

## Open decisions

- Final playable faction roster and how coalition relationships are represented.
- Dated province ownership and gameplay-region structure.
- Capital selection, stable country IDs, faction colours and period insignia.
- Historical force composition and equipment availability.
