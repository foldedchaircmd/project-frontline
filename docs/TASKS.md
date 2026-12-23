# Tasks

- [x] 1. Repository audit and foundation documents
- [ ] 2. Map and scenario foundation
  - [x] 2a. Scaffold Vite + TypeScript + Vitest. Verified by GitHub Actions: `npm ci`, `npm test` (5 tests) and `npm run build` pass; `npm audit` reports 0 vulnerabilities.
  - [x] 2b. About 12 test provinces with terrain, owner and adjacency. Validates non-empty/unique faction and province IDs, valid owners and terrain, neighbour references, no self/repeated neighbours, symmetric adjacency and connectivity through reciprocal links. Verified by GitHub Actions: 3 test files / 24 tests pass, build passes, npm audit reports 0 vulnerabilities.
  - [x] 2c-geo. Real physical geography for western and central Europe (Natural Earth 1:10m), pan and zoom atlas rendering. Awaiting review and merge.
  - [ ] 2c-terrain. Real elevation, then land cover, through the same pipeline.
  - [ ] 2c. Draw the provinces, coloured by owner (not started; needs province geometry on real geography). Done when borders and cities are readable at 1366×768.
  - [ ] 2d. Click a province to see name, terrain and owner.
- [ ] 3. Time and simulation state
- [ ] 4. Unit movement and order drawing
- [ ] 5. Supply and logistics
- [ ] 6. Combat and feedback
- [ ] 7. Enemy operational AI
- [ ] 8. City and population loop
- [ ] 9. Historical scenario content
- [ ] 10. Diplomacy and agreements
- [ ] 11. Polish, save/load, performance, accessibility
- [ ] 12. Investigate multiplayer
