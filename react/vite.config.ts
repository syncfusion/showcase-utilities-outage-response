import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import startupPreload from './scripts/startup-preload.mjs';

// Public base path per the publishing standard: the app is hosted under
// /utilities-outage-response/react on Azure App Service, and the same server
// serves the unprefixed root for local runs.
const BASE = '/utilities-outage-response/react/';

export default defineConfig({
  base: BASE,
  plugins: [
    react(),
    tailwindcss(),
    // Preloads the theme stylesheet and the opened route's chunks from index.html,
    // so a cold load does not discover each file one round trip after another.
    startupPreload({
      base: BASE,
      routes: {
        overview: ['pages/OverviewPage.tsx'],
        outages: ['pages/OutagesPage.tsx'],
        dispatch: ['pages/DispatchPage.tsx'],
        restoration: ['pages/RestorationPage.tsx'],
        healthz: ['pages/HealthPage.tsx'],
      },
      defaultRoute: 'overview',
      themes: { light: /tailwind3-(?!dark)[A-Za-z0-9_-]*\.css$/, dark: /tailwind3-dark-[A-Za-z0-9_-]*\.css$/ },
    }),
  ],
  build: {
    // Keep the Syncfusion foundation packages and each control package in their own
    // chunks, so no page downloads every control and no chunk is oversized.
    rollupOptions: {
      output: {
        manualChunks: (id) => {
          // Group each Syncfusion package into its own chunk so no page downloads every
          // control; heavy control packages (maps, gantt, schedule, kanban, charts)
          // load only through their page routes.
          if (id.includes('node_modules/@syncfusion/')) {
            const match = id.match(/node_modules\/@syncfusion\/([^/]+)/);
            return match ? `sf-${match[1]}` : 'sf-shared';
          }
          return undefined;
        },
      },
    },
  },
});
