# HANDOFF — Project Frontline

## Session snapshot

- Date: 2026-12-23
- Repository: `foldedchaircmd/project-frontline`
- Feature branch: `gameplay/faction-scenario-foundation`
- Base: `main` at `243bb7bb84ad0950b63ee12ec34470aabc7ba1de`
- Draft review: PR #4 — Add reusable faction and scenario foundation.
- The GitHub-connected session modified the remote branch. The user's local checkout was not inspected or changed.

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
- Focused tests use synthetic fixtures only. No historical scenario data or political ownership has been invented.

### Files changed

- Added `src/sim/scenario.ts`.
- Added `tests/scenario.test.ts`.
- Updated `docs/TASKS.md`.
- Updated `docs/TECHNICAL_DESIGN.md`.
- Updated `HANDOFF.md`.

## Validation rules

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

## Verification

GitHub Actions **Project checks**, run #41 on PR #4, passed:

- Dependency installation completed.
- Province data regeneration and no-diff check passed.
- `npm test`: 8 test files, 56 tests passed.
- `npm run build`: production build passed.
- `npm audit --audit-level=high`: 0 vulnerabilities.

Run: https://github.com/foldedchaircmd/project-frontline/actions/runs/51336610627

These checks ran on GitHub's Node.js 22.12.0 runner. No local Node.js commands were executed from this GitHub-connected session.

## Known limitations

- Scenario definitions are not yet loaded by the app or connected to the Canvas renderer.
- The existing `Theatre` / `Province.ownerId` model and test fixtures have not yet been migrated to dated scenario ownership.
- No faction generation, scenario catalogue, scenario-selection UI or historical content has been added.
- No historical data sources have been selected or cited.

## Historical decisions still open

- First war and scenario date.
- Exact theatre/map scope and participating countries.
- Historical political boundaries and how to map them onto the modern Natural Earth geographic features.
- Stable external country identifier scheme.
- Faction colours and insignia for the selected period.
- Credible sources for capitals, territorial control and any later equipment availability.
- Create `docs/HISTORICAL_SOURCES.md` before adding historical scenario content.

Modern Natural Earth Admin-1 boundaries must not be presented as historical borders. The 12-province test theatre remains synthetic test data.

## Next task

Select and research the first historical scenario before adding historical ownership data. Decide the war, date, theatre and participating countries, then create `docs/HISTORICAL_SOURCES.md` with source-backed decisions and a mapping plan from dated political geography to the existing geographic layer.

Do not start province inspection UI or additional geography ahead of that scenario decision. Keep runtime integration, historical content and interface work as separate reviewable steps.
