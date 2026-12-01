# Utilities Outage Response

A browser-based utility outage response showcase built with React and Syncfusion. Explore a synthetic outage scenario through an operational overview, searchable event register, incident workflow board, crew dispatch schedule, and restoration plan.

> This is a demonstration app, not a production outage-management system. It generates synthetic sample data in the browser and does not connect to a utility, backend, or live operational systems. The Situation Assistant returns sample responses from the current browser session; it does not call an external AI model. Do not enter real operational or customer information.

## Features

- **Outage Command Overview (`/overview`)**: review customer impact, committed crews, estimated-restoration-time (ETR) health, open incidents, an outage map, restoration trend, cause mix, and communications feed.
- **Assets & Outage Events (`/outages`)**: search, sort, filter, and group the outage-event register; switch to an incident Kanban board organized by workflow stage and region.
- **Crew Dispatch (`/dispatch`)**: view crew assignments in day, week, and timeline schedule views.
- **Restoration Plan (`/restoration`)**: inspect restoration jobs and their dependent tasks in an hourly Gantt chart.
- Shared reporting-period, region, and cause filters; light and dark themes; responsive navigation.
- **Situation Assistant**: ask for a sample summary of the current outage data on the overview or outage-events page.

## Technology

| Area | Technology |
| --- | --- |
| Frontend | React 18, TypeScript, Vite |
| Navigation | React Router |
| UI and data visualization | Syncfusion EJ2 React components |
| Icons | Lucide React |
| Sample data | Deterministic synthetic data generated in `src/data/fixture.ts` |
| Situation Assistant | In-browser sample provider; no external model |

## Run locally

Prerequisites: Node.js 24 and npm.

```bash
cd frontend/react
npm ci
npm run dev
```

Open the local URL printed by Vite. The app is configured with the base path `/utilities-outage-response/react/`.

To create and serve a production build locally:

```bash
npm run build
npm start
```

The build is written to `frontend/react/dist`. The Node server listens on port `8080` by default; set `PORT` to use another port. It serves the app at `/utilities-outage-response/react/` and also serves the unprefixed root for local hosting.

## Configuration

Syncfusion license registration reads `VITE_SYNCFUSION_LICENSE_KEY` at build time. For a licensed local build, create an untracked `.env.local` file in `frontend/react/`:

```dotenv
VITE_SYNCFUSION_LICENSE_KEY=your-license-key
```

Without a license key, Syncfusion components may display a trial banner. Do not commit license keys or other credentials.

## Project structure

```text
utilities-outage-response/
+-- frontend/
|   +-- react/
|       +-- scripts/       # Startup preload and build helpers
|       +-- src/
|       |   +-- ai/        # In-browser sample Situation Assistant
|       |   +-- app/       # Router and application shell
|       |   +-- components/# Shared shell, filters, and loading states
|       |   +-- data/      # Synthetic outage scenario fixture
|       |   +-- domain/    # Data types, date helpers, and formatting
|       |   +-- pages/     # Overview, events, dispatch, and restoration
|       |   +-- state/     # Session and theme state
|       |   +-- styles/
|       +-- tests/
|       +-- package.json
|       +-- server.mjs
|       +-- vite.config.ts
+-- app.manifest.json
```

## Checks

Run the unit tests and production build from `frontend/react/`:

```bash
npm test
npm run build
```

`npm run test:browser` runs the browser checks, and `npm run evidence` captures the configured UI evidence.

## Demo data and privacy

The app creates a deterministic synthetic scenario when the page opens, with dates relative to the browser's current date. There is no API or database, and operational data is not sent to a service. Browser storage is used for interface preferences; those preferences are local to the current browser. The Situation Assistant uses a local sample provider and session metrics only. This showcase does not provide production authentication, authorization, operational recordkeeping, dispatch integrations, or utility outage processing.
