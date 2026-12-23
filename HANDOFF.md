# HANDOFF — Project Frontline

## Session snapshot

- Date: 2026-12-23.
- Repository: `foldedchaircmd/project-frontline`.
- Task 3A feature branch: `gameplay/faction-scenario-foundation`.
- Task 3A head: `932e2e5a0d89aec0cdafe2c78f46ac4a4ac52134`.
- PR #4: open draft against `main`; six commits ahead of main; not merged.
- Task 3B documentation branch: `historical/first-scenario-source-audit`, created from the exact Task 3A head above.
- PR #5: https://github.com/foldedchaircmd/project-frontline/pull/5 — open draft against `gameplay/faction-scenario-foundation`.
- PR #5 contains documentation changes to five files; inspect the PR for the latest branch-head SHA.
- PR #5 has no CI run yet: `.github/workflows/ci.yml` triggers only for pull requests targeting `main`. After PR #4 is merged, retarget PR #5 to `main` to trigger verification.
- This branch records historical research and owner decisions only. No application code, historical ownership or playable roster is added.
- The GitHub-connected session did not inspect or modify the user's local checkout.

## Current project state

### Implemented before this task

- Vite + TypeScript browser application using a Canvas 2D map renderer.
- Pan and zoom physical map of western and central Europe.
- Modern Natural Earth Admin-1 province boundaries, pinned to v5.1.2 with source SHA-256 verification.
- 1,357 geographic province features with Polygon and MultiPolygon support and preserved interior holes.
- Immutable ownership-state helpers.
- PR #3 merged into `main`; the province map visual milestone was approved by the project owner.

### Added in Task 3A — faction and scenario foundation

- `FactionDefinition` extends the existing stable-ID/name `Faction` with a display colour and optional historical country identifier.
- `ScenarioDefinition` records a stable ID, title, calendar start date, theatre reference, participating faction IDs with capital province IDs, and scenario-specific province ownership.
- `ScenarioContext` provides the faction catalogue, theatre ID and set of valid province IDs.
- `validateScenario` is a pure function returning structured issue codes and subjects.
- Neutral or unowned provinces are represented by omitting them from the ownership map.
- Focused tests use synthetic fixtures only. No historical scenario data or political ownership has been added.

### Files changed in Task 3A

- Added `src/sim/scenario.ts`.
- Added `tests/scenario.test.ts`.
- Updated `docs/TASKS.md`.
- Updated `docs/TECHNICAL_DESIGN.md`.
- Updated `HANDOFF.md`.

### Validation rules

The scenario validator checks:

- Empty scenario IDs and titles.
- Strict Gregorian `YYYY-MM-DD` dates, including month lengths and leap years.
- Scenario/theatre mismatch.
- Empty and duplicate faction catalogue IDs.
- Empty, duplicate and unknown participants.
- Missing and nonexistent capital provinces.
- Capitals not owned by their corresponding participants.
- Ownership entries for nonexistent provinces or unknown factions.
- Ownership assigned to a faction that is in the catalogue but not participating.

Neutral provinces are permitted by omission. The validator does not impose CSS colour syntax rules or catalogue-wide scenario ID uniqueness; those concerns belong to future data/catalogue layers.

## Task 3B — historical scenario research and decisions

### Approved

- First historical scenario: **Western Campaign beginning 10 May 1940**.
- This approves the scenario selection and start date only. It does not approve any province ownership, historical border approximation, capital, start hour, faction colour, order of battle, equipment data or final playable roster.
- Keep the national identities of Germany, France, Britain, Belgium, the Netherlands and Luxembourg distinct from any future alliance or coalition relationships. Six identities do not imply six equal playable armies.
- Do not invent a major Luxembourg combat force. Luxembourg's exact in-game representation remains unresearched.
- Visual direction: a geographical strategic map with animated pixel-art military formations (eventually infantry, tanks, artillery and aircraft). These sprites are presentation only; simulation state and rules must not depend on artwork, animation or zoom.
- CShapes 2.0 geometry and derivatives are excluded from distributed game data for now. ETH Zurich's publisher page states CC BY-NC-SA 4.0. Reconsider only after a deliberate licence review or written permission.

### Still unresolved

- Final playable roster and coalition model.
- Specific 10 May territorial status and the interpretation of individual disputed/exceptional areas (separate 2c-exceptions research).
- How modern Natural Earth Admin-1 features relate to consistent gameplay regions.
- Annexed, occupied, disputed and otherwise exceptional territories.
- Capitals and the distinction between a constitutional capital and seat of government.
- Stable country IDs, period-specific colours and insignia.
- Start hour, orders of battle and equipment availability.
- Whether the one-owner-per-province scenario model is sufficient for sovereignty, occupation and contested control.
- Province adjacency for movement.

### Research limitations

- Ellis's official British history and several supporting historical sources were consulted; source scope and perspective are recorded in `docs/HISTORICAL_SOURCES.md`.
- An RAF Air Historical Branch map titled “The Campaign for Holland, Belgium and France, 10th May, 1940” has been identified. It is an operational map, not a complete political ownership map.
- A National Geographic political map published in May 1940, with boundaries stated as of 1 April 1940, has now been identified and visually reviewed from a full-map reproduction preview. It supplies a contemporaneous high-level baseline, not a 10 May status map or a source for detailed province-edge tracing. No province ownership has been assigned.
- The original Claude patch's proposed country-to-province mapping table is not an approved decision and must not be implemented.

### CShapes licence note

The official ETH Zurich ICR CShapes page identifies the dataset as Creative Commons Attribution-NonCommercial-ShareAlike 4.0 International (CC BY-NC-SA 4.0). The GPL licence reported for the CRAN `cshapes` R package is the package's software licence; it does not replace the GIS dataset licence.

## Verification

Task 3A's final PR head passed GitHub Actions Project checks:

- Run #42: https://github.com/foldedchaircmd/project-frontline/actions/runs/51336774406
- `npm test`: 8 test files, 56 tests passed.
- `npm run build`: production build passed.
- Province-data regeneration and no-diff check passed.
- `npm audit --audit-level=high`: 0 vulnerabilities.
- Runner: Node.js 22.12.0.

These results apply to the Task 3A PR head, not automatically to this new documentation branch. Confirm CI on the Task 3B PR before treating it as verified. No local Node.js commands were run in the GitHub-connected session.

## Task 3B files

- `docs/HISTORICAL_SOURCES.md`: candidate comparison, source register, scope limitations and blocked mapping gates.
- `docs/TASKS.md`: research decision recorded; maps, regions and exceptions are explicit blockers.
- `docs/GAME_DESIGN.md`: scenario selection and pixel-formation visual direction.
- `docs/TECHNICAL_DESIGN.md`: strict separation between simulation and sprite presentation.
- `HANDOFF.md`: this handoff, retaining the Task 3A implementation and verification record.

## 2c-maps progress — 2026-12-23 (initial survey complete)

Full record: `docs/HISTORICAL_SOURCES.md` section 9.

- **M1 — Ellis, “German Dispositions on 10th May 1940”:** owner-attached reproduction inspected at 256 × 336 px. It depicts German Army Group dispositions. Its legend keys dash-dot Army Group boundaries but does not define the solid lines. Fine frontier detail remains unresolved.
- **M2 — Army University Press Figure 1.1:** caption and extracted text are available, but the graphic itself has not been seen. It is an optional follow-up, not a blocker to the initial map survey.
- **M3 — RAF Air Ministry Map 4, “The Campaign for Holland, Belgium and France, 10th May, 1940”:** official RAF index and map entry identify Map 4, its date and keyed legend. Extracted map description records dash-dot Army Group operational boundaries; solid arrows for initial German Army thrusts; dashed arrows for subsequent thrusts; Army Group/Fliegerkorps associations; principal Low Countries and northern France labels; and a separate Norway depiction. Direct PDF screenshot failed, so full-resolution visual verification remains optional. This is operational evidence, not political-boundary or legal-status evidence.
- **M4 — RAF AHB “Targets Attacked by the Royal Air Force, May 10th 1940 to May 14/15th 1940”:** the owner reports inspecting the supplied image. The image's title, dates, scale and legend correspond to the official RAF entry for **Map No. 109**. The number is not legible on the image itself; official RAF page confirms the map number and metadata. It depicts dated RAF air attacks and includes a keyed dash-dot international-boundary symbol. It does not depict army positions, a ground front, advance arrows, occupation, annexation or legal status.
- **M1/M4 comparison:** different subjects (German ground dispositions versus RAF air targets); no broad conflict was noticed. M1's solid lines are not keyed; M4 explicitly keys its dash-dot international-boundary lines. Eupen-Malmedy boundary detail remains unresolved.
- **M5 — Ellis, “Europe in 1939 and 1940”, p. 329:** HyperWar index lead only; image not opened. Optional cross-check.
- **M6 — National Geographic, “Europe and the Near East” (May 1940):** international boundaries stated as of 1 April 1940; 1:6,000,000; full-map reproduction preview visually reviewed and publisher/catalogue metadata checked. It provides a contemporaneous political/geographic baseline, not a 10 May military-control snapshot or precise boundary source.
- No province ownership or geometry has changed.

### Files updated in this 2c-maps pass

- `docs/HISTORICAL_SOURCES.md`: section 9 records M1–M6, adds the National Geographic political-map baseline and distinguishes contemporary political boundaries from operational evidence.
- `docs/TASKS.md`: marks the initial 2c-maps survey complete; M2/M3 full-resolution graphics and Ellis p. 329 remain optional follow-ups.
- `HANDOFF.md`: records the completed initial map survey and the next research tasks while preserving Task 3A implementation and verification details.

Documentation only. No application code, ownership data, runtime integration or geography changes.

## Next tasks — 2c-regions, then 2c-exceptions

The initial 2c-maps survey is complete for current project needs. The selected evidence set is:

- **M6 — National Geographic, “Europe and the Near East” (May 1940; boundaries as of 1 April 1940):** contemporary political/geographic baseline, visually reviewed from a full-map reproduction preview.
- **M1 — Ellis, “German Dispositions on 10th May 1940”:** operational disposition sketch; inspected only at 256 × 336 px, so do not use it for fine frontier tracing.
- **M4 — RAF Map No. 109:** dated RAF air-target map for 10–14/15 May 1940; image description and official identity recorded.
- **M3 — RAF Map 4:** official source description and legend recorded; full graphic not independently inspected.

The M2 Army University Press graphic, M3 full-resolution RAF plate, M5 Ellis p. 329 plate and a larger M1 scan can be revisited only if a specific research question requires them. Do not make the user hunt for these images as a prerequisite to progress.

Next, complete **2c-regions** (compare Natural Earth Admin-1 with consistent gameplay regions), then **2c-exceptions** (verify annexed, occupied and disputed territories). Only after both reviews may 2c-ownership be proposed. Keep all ownership data and geometry changes out of these research tasks.
