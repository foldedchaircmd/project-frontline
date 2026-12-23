# Technical design

## Current baseline

- Browser application: Vite + TypeScript.
- Tests: Vitest.
- UI: plain HTML and CSS; no component framework.
- Planned strategic-map renderer: Canvas 2D.
- Node.js requirement: 22.12.0 or newer.

## Source layout

- `src/sim/`: domain models and simulation rules. No DOM or rendering imports.
- `src/data/`: scenario data such as factions, provinces, units and cities.
- `src/ui/`: rendering, layout and input handling.
- `tests/`: model and simulation tests.

## Province model (Task 2b)

- Factions are referenced by stable string IDs.
- Provinces contain stable IDs, names, terrain, owner IDs and neighbour IDs.
- Neighbour links must be reciprocal.
- Connectivity is evaluated through reciprocal links, not one-way references.
- Scenario validation returns structured issue codes and subjects so tools and future editors can report errors without parsing messages.
- The 12-province test theatre is invented fixture data, not historical content.

## Simulation rules

- Keep simulation rules independent of rendering.
- Use stable string IDs for provinces, factions, units and cities.
- Use deterministic seeded data where appropriate.
- Future time progression should use a fixed simulation tick independent of frame rate.
- Save data should carry a version number.

## Design constraints

- Prefer a compact, legible strategic map and purpose-built interfaces.
- Avoid generic dashboard patterns, robotic copy, gratuitous gradients/glow and decorative UI.
- Historical data must be sourced and distinguished from gameplay abstractions.
