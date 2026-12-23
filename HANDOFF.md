# HANDOFF — Project Frontline

## Session snapshot
- Date: 2026-12-23
- Agent/session: Claude session 1 foundation package, transferred and published by ChatGPT
- Repository and branch: `foldedchaircmd/project-frontline`, `main`
- Latest commit: update this line after the next repository change
- Working tree: clean after the foundation files are committed

## Current project state
- Implemented and confirmed working: repository foundation documentation only.
- Partially implemented: nothing playable.
- Not implemented: all game systems and application code.

## Work completed
- Unpacked and verified the session-one ZIP.
- Published `README.md`, `docs/TECHNICAL_DESIGN.md`, `docs/GAME_DESIGN.md`, `docs/HISTORICAL_SOURCES.md`, and `docs/TASKS.md` to the repository.
- Recorded the anti-template presentation standard in `docs/GAME_DESIGN.md`.
- The full Claude master prompt is supplied separately with the session package; copy it into the repository as `PROJECT_FRONTLINE_CLAUDE_MASTER_PROMPT.md` if it is not present.

## Verification
- ZIP archive: extraction completed without errors; 8 entries listed, including the `docs/` directory.
- GitHub: repository write permission confirmed; documentation commits succeeded on `main`.
- Build, tests and runtime: not run; there is no application code or package manifest yet.
- Visual verification: not applicable; there is no game UI yet.

## Decisions and constraints
- Proposed, not yet validated: TypeScript + Vite + Canvas 2D + Vitest.
- Single-player vertical slice first; multiplayer is deferred.
- Avoid generic AI-generated wording and template-like UI. Prefer original, purposeful, historically grounded presentation.
- The first scenario (war, year, theatre and factions) remains undecided.

## Next session — do this first
1. Read the master prompt and this handoff, then inspect the actual repository and current Git state.
2. Continue with task `2a` in `docs/TASKS.md`: scaffold Vite + TypeScript + Vitest.
3. Acceptance: `npm run build` and `npm test` pass, and `npm run dev` displays a working starter page.
4. Keep simulation logic separate from rendering. Do not start combat, AI or city systems in this scaffold task.
5. Update this handoff with the exact commit, files changed, commands run and test results.

## Suggested prompt for the next session
Continue Project Frontline. Read the master prompt and `HANDOFF.md`, verify the current repository state and the claims above, then work only on task 2a in `docs/TASKS.md`. Keep the change small, run the build and tests, inspect the rendered starter page if possible, and update `HANDOFF.md` before stopping. Do not start unrelated features or claim checks passed unless you ran them.