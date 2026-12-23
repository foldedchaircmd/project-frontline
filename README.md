# Project Frontline

A historically grounded strategy game set in the 1914–1945 era. The intended focus is operational planning, fronts, logistics, combined arms, cities and public morale.

## Current state

The repository has a working Vite + TypeScript + Vitest scaffold. The current screen is only a development shell: no theatre map, province data, simulation rules, units, AI or campaign content have been implemented yet.

The application deliberately uses plain TypeScript, HTML and CSS as its starting point. The map renderer is intended to be built separately with Canvas 2D; no UI framework is required for the current foundation.

## Requirements

- Node.js 22.12.0 or newer
- npm

## Commands

```sh
npm ci
npm run dev
npm test
npm run build
```

Task 2a was verified with GitHub Actions: 2 test files / 5 tests passed, the production build completed, and `npm audit` reported 0 vulnerabilities.

Next: Task 2b — define a small connected test theatre with terrain, ownership and symmetric province adjacency.
