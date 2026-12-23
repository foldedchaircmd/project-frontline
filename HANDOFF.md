# HANDOFF — Project Frontline

## Session snapshot
- Date: 2026-12-23
- Agent/session: ChatGPT GitHub-connected implementation session
- Repository: `foldedchaircmd/project-frontline`
- Branch: `gameplay/simulation-clock`
- Latest tested implementation commit before this handoff-only update: `f0f93322df02f82bdd4f74acfffe1c2bb20175cf`.
- PR #6: open draft against `main`; this branch contains the map-connected infantry command exercise and first stored defensive-line/offensive-axis plans. Latest implementation head above is CI-verified; the handoff update itself is documentation-only.
- PR #4: open draft against `main`, faction/scenario data contract; not merged (head `932e2e5a0d89aec0cdafe2c78f46ac4a4ac52134`).
- PR #5: open draft against `gameplay/faction-scenario-foundation`, historical decision/source documentation; not merged (head `1fb3967e7da2ac5cdc777b6549e2d70b6b89f092`).
- PR #6 is based directly on `main` at `243bb7bb84ad0950b63ee12ec34470aabc7ba1de`; it is intentionally separate from PRs #4 and #5. Do not merge or overwrite them.
- Working tree: GitHub contents API only; user's local checkout was not inspected or changed.

## Current project state

### Implemented and confirmed on main
- Vite + TypeScript browser application using a Canvas 2D renderer.
- Pan/zoom physical map of western and central Europe.
- Natural Earth 1:10m physical geography and modern Admin-1 province outlines.
- Province ownership helper functions and a 12-province synthetic test theatre.
- The 12-province theatre is fixture data, not a playable or historical scenario.

### Added on PR #6 branch
- Fixed-step clock and versioned deterministic world-step runner.
- `src/sim/formation.ts`: first infantry formation data model with stable IDs, faction ownership, current province, personnel/maximum personnel, organisation, order and movement progress.
- Explicit `hold` and `advance` orders. Hold cancels movement and resets progress.
- Advance is limited to an adjacent, reciprocal, friendly-held province. Enemy-held provinces are blocked until attack orders/combat are implemented; movement does not silently occupy hostile territory.
- A one-province advance takes four simulation ticks as a provisional gameplay abstraction, not historical time.
- Formation updates process in stable ID order and preserve roster/display order.
- `src/data/testFormations.ts` provides two synthetic opposing infantry formations for the command exercise only.
- `src/data/testMapPositions.ts` places those synthetic province IDs at clearly labelled, fictional anchors on the existing Europe atlas. These are not real province centroids or historical positions.
- `src/ui/map/infantryLayer.ts` draws tiny chunky pixel infantry figures with a two-frame march cycle, faction-colour tunics and a small sandbag cue for a holding formation. Rendering is a presentation layer; the sandbag cue is not an entrenchment mechanic.
- `src/ui/map/mapView.ts` now runs the fixed-step simulation in the browser, supports map-marker/command-strip selection, live tick and pause/1×/2×/4× controls, Hold, and Advance to an adjacent friendly test province.
- `src/sim/operationPlan.ts` stores validated `defensive-line` and `offensive-axis` plans in simulation state. Each plan is assigned to one formation and records an ordered province path and creation tick.
- Defensive lines are restricted to adjacent friendly-held provinces. Offensive axes can cross friendly provinces and must end at the first hostile province; the route cannot continue through hostile territory.
- `src/ui/map/operationLayer.ts` snaps the player's drag to the nearest legal adjacent synthetic province anchor and renders confirmed plans plus a temporary preview. Pan/zoom and plan drawing use separate input modes.
- The player chooses the plan type, begins dragging on the selected formation marker, releases to review, then confirms or cancels. Escape cancels the draft. Confirmed plans remain in the versioned in-memory exercise world.
- `src/ui/renderMapScreen.ts` and `src/styles.css` provide the compact field-command strip and plan controls alongside the existing pan/zoom Europe map.
- Automated tests cover plan validation, territorial limits, cancellation, screen snapping and map controls.

### Not implemented yet
- The two synthetic formations are not historical forces and the map anchors are not actual province geometry or ownership.
- Plans currently accept one formation each. Multiple-formation front assignment, distribution across a front, fallback lines and withdrawal links are not implemented.
- Confirmed plans are records only: no automatic movement, attack execution, hostile occupation, combat or encirclement resolution yet.
- Supply, entrenchment state, cities/population, policies, economy, production, equipment research, diplomacy and AI remain unimplemented.
- The current command exercise is not the final playable game or final map scale.

## Work completed this session
- Objective: add the first map-drawn operation planning layer with explicit formation assignment and confirm/cancel.
- Files added:
  - `src/sim/operationPlan.ts` — operation plan state, contiguous route validation and cancellation.
  - `src/ui/map/operationLayer.ts` — province-anchor snapping, plan rendering, offensive arrowhead and preview.
  - `tests/operationPlan.test.ts` — operation route, faction, endpoint and cancellation rules.
  - `tests/operationLayer.test.ts` — legal screen snapping for defensive and offensive routes.
- Files updated:
  - `src/ui/map/mapView.ts` — operation drawing mode, drag capture, preview, confirmation into world state, cancel/Escape and plan list.
  - `src/ui/renderMapScreen.ts` and `src/styles.css` — defensive-line/offensive-axis controls and confirmed plan list.
  - `tests/renderMapScreen.test.ts`, `README.md`, `docs/TASKS.md`, `docs/TECHNICAL_DESIGN.md`, `HANDOFF.md`.
- Existing infantry movement and simulation clock remain connected. No geography, historical ownership, deployment or province data changed.

## Verification
- GitHub Actions Project checks run #81 passed on code head `f0f93322df02f82bdd4f74acfffe1c2bb20175cf`: https://github.com/foldedchaircmd/project-frontline/actions/runs/51360994226
- Run #81: dependency installation passed; province data regeneration/no-diff passed; `npm test` passed (13 test files / 94 tests); `npm run build` passed; `npm audit --audit-level=high` passed with 0 vulnerabilities.
- Run #79 verified the initial operation-planning implementation. Run #81 additionally verifies the final UI guard that prevents confirming an offensive axis until it reaches hostile territory.
- No local `npm ci`, `npm test` or build was run: this session used GitHub file operations and did not modify the user's local checkout.
- No browser screenshot/manual visual inspection was available. The domain rules and map-snapping functions are tested, but the actual drag gesture, sprite/map composition and panel layout still require visual browser review.

## Decisions and constraints
- The user's original Project Frontline Master Prompt is the canonical specification. One small, verifiable objective per session; inspect actual code/Git state first; preserve user work; no force-push/reset; update this handoff every session.
- Product: original 1914–1945, single-player-first real-time .io-style strategy with operational warfare depth and autonomous settlements.
- Use OpenFront/Crownage/HOI4 only as high-level references. Do not copy their code, distinctive UI, maps or artwork.
- Fronts, fallback lines, offensive arrows/objectives, formation assignment and geography-aware orders should support encirclement and controlled withdrawal.
- Population, available manpower and active military are distinct. Policies/doctrine influence mobilisation, production and organisation; mass matters but must be constrained by supply, terrain, readiness and coordination.
- Towns develop autonomously; player projects/policies influence growth. Cities, civilian morale and industry affect what the country can sustain.
- Supply heavily influences operations and combat. Explain outcomes through concrete causes.
- Troop-art direction: tiny, chunky, cute/readable low-resolution pixel figures built from a small number of large pixels, with tiny sandbag clusters. States show advance, hold and defence. Do not use large detailed soldier sprites. Art remains a presentation layer driven by simulation order/status. No sprite sheet has been committed.
- Fixed ticks are independent of rendering. Player and AI use the same simulation rules.
- Historical equipment, deployment and political claims require credible sources. Do not invent historical facts.
- Multiplayer remains deferred until the single-player core works.

## Next session — do this first
1. Visually review the live browser at normal desktop and smaller window sizes. Check drag initiation on the selected marker, province snapping order, confirmed-plan visibility and whether normal pan/zoom still works after cancel/confirm.
2. Then complete Task 4d-b: assign multiple formations to one defensive front/operational axis and distribute them along the planned sectors without forcing every formation to occupy the same province.
3. Acceptance criteria: a plan can list more than one formation; all assigned formations belong to the same faction; assignments are deterministic and visible; removing a formation updates the plan; no hostile movement or capture is implied.
4. After front assignment and fallback-line planning are working, follow the master roadmap into supply/logistics before combat resolution. Keep the current theatre and map anchors explicitly synthetic.
5. Relevant files: `src/sim/operationPlan.ts`, `src/ui/map/operationLayer.ts`, `src/ui/map/mapView.ts`, `src/sim/formation.ts`, `src/data/testMapPositions.ts`, `docs/TASKS.md`, and tests.
6. Starting commands: `npm ci`, `npm test`, `npm run build`, `npm run dev`.

## Suggested prompt for the next session
Continue Project Frontline from live PR #6. Read the user's original Master Prompt and this handoff. Verify the actual branch head, PR base and newest CI. Review the drag-plan interaction in a browser. Then work only on multi-formation assignment to an existing defensive-line/offensive-axis plan. Keep plan rules in `src/sim/operationPlan.ts`, map presentation in `src/ui/map/operationLayer.ts`, add focused tests, run the full checks, and update HANDOFF.md. Do not add combat or supply in this task. Preserve PRs #4 and #5; do not merge or force-push.
