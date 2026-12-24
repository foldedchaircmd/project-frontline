# Frontline on the OpenFront foundation

- Upstream: github.com/openfrontio/OpenFrontIO at
  `b80ceccf72b8bef37c98dc392b21b5b0485ab15c`, merged with its history.
- Base: `main` at `243bb7b`. Old implementation:
  `gameplay/simulation-clock` at `60f4c68` (PR #6), plus `main` history.
  Old docs: `docs/frontline-legacy/`.
- Left out: `proprietary/` (all rights reserved) and upstream deploy
  workflows. Missing artwork is replaced with our own placeholders. No
  Frontline gameplay has been ported.

## Run

Node >=24.15 <25 and npm >=12.1 <13.

    npm run inst        # not npm install
    npm run dev         # http://localhost:9000
    npm test -- --shard=1/3   # and 2/3, 3/3
    npm run build-prod

## External services

The client and local game server start without accounts. Online cosmetics,
login, leaderboards and matchmaking call api.openfront.dev or a local service
on port 8787 and log errors without them. Do not point Frontline at OpenFront's
services for real use. Solo play in a GPU browser is not yet verified.

## Licensing (not legal advice)

Code is AGPL-3.0 with Section 7 attribution terms: keep LICENSE, LICENSING.md
and visible copyright notices, do not present the fork as OpenFront, and offer
source to network users. `resources/` is CC BY-SA 4.0 with attribution. Before
any public hosting, remove OpenFront branding, store and Steam links, and
replace anything that referred to `proprietary/`.

## Architecture for Frontline

Add `packages/frontline` (pure simulation): provinces as sets of map tiles
with their own owner table; regiments as separate entities with their own
orders; logistics as a graph over provinces. Run it from the engine worker's
tick and send read-only snapshots to new render layers. Reuse terrain and
pathfinding; do not store regiments as OpenFront troops or provinces as player
tiles.
