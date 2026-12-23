# Tasks

- [x] 1. Repository audit and foundation documents
- [x] 2. Map and scenario foundation
  - [x] 2a. Scaffold Vite + TypeScript + Vitest. Verified by GitHub Actions.
  - [x] 2b. About 12 test provinces with terrain, owner and adjacency. Validates stable IDs, valid owners and terrain, neighbour references, symmetric adjacency and connectivity.
  - [x] 2c-geo. Natural Earth 1:10m physical geography, pan/zoom atlas rendering. Merged to `main` in PR #1.
  - [ ] 2c-terrain. Alps Copernicus GLO-90 sample, elevation queries and relief rendering. Assets generated; terrain build and project CI pass (43 tests, production build, high-severity audit). Visual desktop/mobile review remains pending; draft PR #2 is open.
  - [ ] 2c. Draw provinces, coloured by owner. Needs province geometry on real geography.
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
