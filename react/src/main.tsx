import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerLicense } from '@syncfusion/ej2-base';
import { RouterProvider } from 'react-router-dom';
import { AppRouter } from './app/AppRouter';
import { ThemeProvider } from './state/theme';
import { SessionProvider } from './state/session';
import { applyAppCulture } from './domain/locale';
import './styles/tokens.css';
import './styles/app.css';

// The Syncfusion license key comes from the build environment; the app runs without
// banner noise when a key is present and plainly shows its absence otherwise.
const licenseKey = import.meta.env.VITE_SYNCFUSION_LICENSE_KEY;
if (licenseKey) registerLicense(licenseKey);

// One culture for every Syncfusion control (en-US); charts, grids and pickers then
// format with their own format properties.
applyAppCulture();

const root = createRoot(document.getElementById('root')!);
root.render(
  <StrictMode>
    <ThemeProvider>
      <SessionProvider>
        <RouterProvider router={AppRouter} />
      </SessionProvider>
    </ThemeProvider>
  </StrictMode>,
);

// Remove the static startup frame once the theme stylesheet has actually loaded (its
// load event, not link.sheet, which exists the moment the link is inserted).
// The startup frame is removed by the shell once the theme has applied and the real
// layout has painted (removing it on the stylesheet's load event alone leaves a
// full-viewport layout shift while React is still laying the shell out).
