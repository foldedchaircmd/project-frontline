# Project Frontline

A historically grounded strategy game set in the 1914–1945 era. The intended focus is operational planning, fronts, logistics, combined arms, cities and public morale.

## Current state

The repository has a Vite + TypeScript + Vitest scaffold and a validated 12-province test theatre. The theatre is invented test data, not a historical scenario. The current screen remains a development shell; province rendering, units, combat and AI have not been implemented.

The application uses plain TypeScript, HTML and CSS. Simulation models and scenario data are kept separate from presentation. The map renderer is planned as Canvas 2D.

## Requirements

- Node.js 22.12.0 or newer
- npm

## Commands

```sh
npm ci
npm run dev
npm test
npm run build
npm audit --audit-level=high
```

Task 2a and Task 2b are implemented. GitHub Actions is the authoritative record for the latest verification results.

Next: Task 2c — draw the twelve provinces, coloured by faction ownership, with legible borders and urban markers at 1366×768.
