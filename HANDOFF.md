# HANDOFF — Project Frontline

## Session snapshot
- Date: 2026-12-23
- Agent/session: ChatGPT GitHub-connected implementation session
- Repository: `foldedchaircmd/project-frontline`
- Branch: `gameplay/simulation-clock`
- Base: `main` at `243bb7bb84ad0950b63ee12ec34470aabc7ba1de`
- PR #6: open draft against `main`; verify latest head and CI before next session.
- PR #4: open draft against `main`, faction/scenario data contract; not merged.
- PR #5: open draft against `gameplay/faction-scenario-foundation`, historical decision/source documentation; not merged.
- Gameplay branch is separate from PRs #4 and #5. Do not merge or overwrite them.
- Working tree: GitHub file/contents operations only; user's local checkout was not inspected or changed.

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
- `src/data/testFormations.ts` provides two synthetic opposing infantry formations for tests only.
- Tests cover both factions, faction/province validation, invalid destinations, hostile territory blocking, hold, cancellation, movement progress, runner integration and deterministic repeatability.
- README, technical design, task list and handoff updated.

### Not implemented yet
- Formation data is not connected to the browser app or real map.
- No visible troop sprites or animation. The agreed art direction is tiny, chunky, cute/readable pixel soldiers and small sandbag clusters, not large detailed sprite art.
- No player-facing formation selection, mouse-drawn front, fallback line, offensive arrow or attack objective.
- No attack order, combat, capture/occupation, supply, entrenchment, city/population, policy, diplomacy or AI.
- No historically placed formations. The only formations so far are fictional synthetic test fixtures.
- The app is not playable yet.

## Work completed this session
- Objective: implement the first infantry formation and fixed-tick hold/advance movement model.
- Files changed:
  - `src/sim/formation.ts` (new)
  - `src/data/testFormations.ts` (new synthetic fixtures)
  - `tests/formation.test.ts` (new)
  - `docs/TECHNICAL_DESIGN.md`
  - `docs/TASKS.md`
  - `README.md`
  - `HANDOFF.md`
- No geography, historical ownership, scenario content, map renderer or sprite assets changed.

## Verification
- GitHub Actions Project checks run #60 passed on code head `6768a32cb8f8652cd57db15e4f882f5662624988`: https://github.com/foldedchaircmd/project-frontline/actions/runs/51355061822
- Run #60: dependency installation passed; province data regeneration/no-diff passed; `npm test` passed (10 files / 78 tests); `npm run build` passed; `npm audit --audit-level=high` reported 0 vulnerabilities.
- The current handoff update is documentation-only after the tested code head; it does not change simulation behavior or tests.
- Earlier failed checks (#53–#59) caught test-order assumptions, a missing integration-test import and a widened TypeScript literal. Those issues were corrected before passing run #60.
- No local command execution or manual browser/visual inspection was performed in this GitHub-connected session.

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
1. Implement a small synthetic gameplay-map presentation for the 12-province test theatre so the two infantry formations can be seen and selected; connect it to the simulation runtime without changing the existing real-Europe geography map.
2. Acceptance criteria:
   - Show the 12 synthetic provinces as an explicitly labelled test scenario, with each faction's territory visually distinct.
   - Draw tiny chunky infantry sprites (few large pixels, no detailed faces/uniforms) at formation positions; preserve pixel edges with nearest-neighbour rendering.
   - Show advancing/holding state from the actual simulation order, not a separately animated decoration.
   - Provide working pause/1×/2×/4× controls and a clear selected-formation readout.
   - Let the player issue Hold and adjacent friendly Advance orders; no enemy province occupation.
   - Add a focused browser/manual verification and update the handoff. Keep the interface map-led and restrained.
3. Relevant files: `src/data/testTheatre.ts`, `src/data/testFormations.ts`, `src/sim/formation.ts`, `src/sim/runner.ts`, `src/ui/`, `src/styles.css`, and tests.
4. Starting commands: `npm ci`, `npm test`, `npm run build`, `npm run dev`.

## Suggested prompt for the next session
Continue Project Frontline from live PR #6. Read the user's Master Prompt and this handoff, verify branch head and latest CI, then implement only the isolated synthetic 12-province gameplay-map presentation described above. Connect it to the real simulation runtime and tiny chunky pixel infantry sprites. Keep the current Europe map unchanged, add functional speed controls and formation selection/orders, test the complete interaction, and update HANDOFF.md. Do not add combat, supply, city development or historical deployments in that session.
