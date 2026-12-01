import { lazy, Suspense, useEffect, useMemo } from 'react';
import { createBrowserRouter, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { MapIcon, TableIcon, CalendarDays, BarChart3, Zap, Moon, Sun } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { useTheme } from '../state/theme';
import { ThemeToggle } from '../components/ThemeToggle';
import { LoadingState } from '../components/LoadingState';

// Every routed page loads lazily so the first page does not download every control;
// Maps (heavy) stays in its own page chunk and never reaches the entry chunk.
const OverviewPage = lazy(() => import('../pages/OverviewPage'));
const OutagesPage = lazy(() => import('../pages/OutagesPage'));
const DispatchPage = lazy(() => import('../pages/DispatchPage'));
const RestorationPage = lazy(() => import('../pages/RestorationPage'));
const HealthPage = lazy(() => import('../pages/HealthPage'));

export const NAV_ITEMS = [
  { id: 'overview', label: 'Outage Command Overview', href: '/overview', icon: MapIcon },
  { id: 'outages', label: 'Assets & Outage Events', href: '/outages', icon: TableIcon },
  { id: 'dispatch', label: 'Crew Dispatch', href: '/dispatch', icon: CalendarDays },
  { id: 'restoration', label: 'Restoration Plan', href: '/restoration', icon: BarChart3 },
] as const;

function Shell() {
  const location = useLocation();
  const navigate = useNavigate();
  const { ready } = useTheme();
  useEffect(() => {
    // The static startup frame stays until the real shell (with the theme applied)
    // has painted, so removing it is not a full-viewport layout shift.
    if (ready) requestAnimationFrame(() => document.getElementById('app-boot')?.remove());
  }, [ready]);
  const currentId = useMemo(() => {
    const segment = location.pathname.split('/')[1] ?? 'overview';
    return NAV_ITEMS.some(item => item.id === segment) ? segment : 'overview';
  }, [location.pathname]);

  return (
    <AppShell
      appName="Northbay Outage Response"
      appSubtitle="Emergency operations"
      storageKey="utilities-outage-response-nav-collapsed"
      currentId={currentId}
      items={NAV_ITEMS.map(item => ({ ...item }))}
      logo={<Zap size={20} aria-hidden="true" />}
      headerEnd={<ThemeToggle />}
      onNavigate={(id) => navigate(NAV_ITEMS.find(i => i.id === id)?.href ?? '/overview')}
    >
      {/* Keyed by page: React Router keeps the previous page on screen during a
          transition, so the boundary must remount to show the route indicator. */}
      <Suspense key={currentId} fallback={<LoadingState label={`Loading ${NAV_ITEMS.find(i => i.id === currentId)?.label ?? 'page'}…`} />}>
        <Outlet />
      </Suspense>
    </AppShell>
  );
}

// The router lives under the published base path, matching the build's `base`.
export const AppRouter = createBrowserRouter(
  [
    {
      path: '/',
      element: <Shell />,
      children: [
        { index: true, element: <Navigate to="/overview" replace /> },
        { path: 'overview', element: <OverviewPage /> },
        { path: 'outages', element: <OutagesPage /> },
        { path: 'dispatch', element: <DispatchPage /> },
        { path: 'restoration', element: <RestorationPage /> },
      ],
    },
  ],
  { basename: '/utilities-outage-response/react' },
);
