// Reference app shell for a full showcase with left navigation.
//
// Wide screens (>= 1024px): a Syncfusion Sidebar that pushes the content. Expanded it is
// 240px with icon + label; collapsed it docks to a 64px icon strip that keeps every page
// icon, highlights the current page and names each icon in a Syncfusion Tooltip.
// Narrow screens: the same Sidebar slides over the content and hides completely.
// The top bar is a Syncfusion AppBar. Its menu control is a Syncfusion Button.
//
// Copy this file and app-shell.css into the app, then adapt brand, items and header
// actions. Keep the behaviour described above.
import { useCallback, useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { Menu, PanelLeftClose, PanelLeftOpen, X, type LucideIcon } from 'lucide-react';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { AppBarComponent, SidebarComponent } from '@syncfusion/ej2-react-navigations';
import { TooltipComponent, type TooltipEventArgs } from '@syncfusion/ej2-react-popups';
import './app-shell.css';

export interface NavItem {
  id: string;
  label: string;
  href: string;
  icon: LucideIcon;
}

export interface AppShellProps {
  appName: string;
  appSubtitle?: string;
  logo: ReactNode;
  items: NavItem[];
  currentId: string;
  // Called for plain left clicks so the app can route in-page; modified clicks keep
  // the browser default (new tab, new window).
  onNavigate: (id: string, event: MouseEvent<HTMLAnchorElement>) => void;
  headerStart?: ReactNode;
  headerEnd?: ReactNode;
  footer?: ReactNode;
  // localStorage key for the remembered collapsed state, e.g. '<app-id>-nav-collapsed'.
  storageKey: string;
  children: ReactNode;
}

// Must match --app-shell-breakpoint in app-shell.css.
const NARROW_QUERY = '(max-width: 1023.98px)';
const SIDEBAR_ID = 'app-shell-sidebar';
const MENU_BUTTON_ID = 'app-shell-menu-button';

function useNarrow() {
  const [narrow, setNarrow] = useState(() => window.matchMedia(NARROW_QUERY).matches);
  useEffect(() => {
    const media = window.matchMedia(NARROW_QUERY);
    const sync = () => setNarrow(media.matches);
    // Some engines skip the media-query change event under size emulation or zoom;
    // a resize listener keeps the shell in step either way.
    media.addEventListener('change', sync);
    window.addEventListener('resize', sync);
    return () => { media.removeEventListener('change', sync); window.removeEventListener('resize', sync); };
  }, []);
  return narrow;
}

function readCollapsed(key: string) {
  try { return localStorage.getItem(key) === 'true'; } catch { return false; }
}

export function AppShell(props: AppShellProps) {
  const { appName, appSubtitle, logo, items, currentId, onNavigate, headerStart, headerEnd, footer, storageKey, children } = props;
  const narrow = useNarrow();
  const [collapsed, setCollapsed] = useState(() => readCollapsed(storageKey));
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [animate, setAnimate] = useState(false);
  const workspaceRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<TooltipComponent>(null);
  // Read by the tooltip handler, which Syncfusion keeps from the first render.
  const docked = !narrow && collapsed;
  const dockedRef = useRef(docked);
  dockedRef.current = docked;

  // No slide-in animation on first paint; animate user toggles only.
  useEffect(() => { setAnimate(true); }, []);
  // The workspace's margin transition must not run on the first paint: React mounts
  // with the sidebar state only after the static frame, and animating margin-left
  // from 0 to 240px reads as a large layout shift while the page loads.
  useEffect(() => {
    const root = document.querySelector('.app-shell');
    const frame = requestAnimationFrame(() => root?.classList.add('app-shell--ready'));
    return () => cancelAnimationFrame(frame);
  }, []);
  useEffect(() => { if (!narrow) setDrawerOpen(false); }, [narrow]);
  useEffect(() => {
    try { localStorage.setItem(storageKey, String(collapsed)); } catch { /* optional */ }
  }, [collapsed, storageKey]);
  useEffect(() => { if (!docked) tooltipRef.current?.close(); }, [docked]);

  // Charts, Maps and Dashboard Layout re-measure only on a window resize. Docking changes
  // the content width without one, so announce it once the width transition has finished.
  useEffect(() => {
    if (narrow || !animate) return;
    const workspace = workspaceRef.current;
    let done = false;
    const announce = () => {
      if (done) return;
      done = true;
      window.dispatchEvent(new Event('resize'));
    };
    const onEnd = (event: TransitionEvent) => { if (event.target === workspace && event.propertyName === 'margin-left') announce(); };
    workspace?.addEventListener('transitionend', onEnd);
    const fallback = window.setTimeout(announce, 400); // reduced motion: no transition fires
    return () => { workspace?.removeEventListener('transitionend', onEnd); window.clearTimeout(fallback); };
  }, [collapsed, narrow, animate]);

  const closeDrawer = useCallback((returnFocus: boolean) => {
    setDrawerOpen(false);
    if (returnFocus) document.getElementById(MENU_BUTTON_ID)?.focus();
  }, []);

  // Narrow drawer: Escape and an outside click close it; opening focuses the current page.
  useEffect(() => {
    if (!narrow || !drawerOpen) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') closeDrawer(true); };
    const onPointer = (event: Event) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (document.getElementById(SIDEBAR_ID)?.contains(target)) return;
      if (document.getElementById(MENU_BUTTON_ID)?.contains(target)) return;
      closeDrawer(false);
    };
    // A timer, not requestAnimationFrame: frames pause while a page is hidden, so an
    // automated check would never see the focus move.
    const focusTimer = window.setTimeout(() => {
      document.querySelector<HTMLElement>(`#${SIDEBAR_ID} [aria-current="page"]`)?.focus();
    }, 50);
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('touchstart', onPointer);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('touchstart', onPointer);
    };
  }, [narrow, drawerOpen, closeDrawer]);

  function toggle() {
    if (narrow) setDrawerOpen(open => !open);
    else setCollapsed(value => !value);
  }

  function onLinkClick(id: string, event: MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    onNavigate(id, event);
    if (narrow) closeDrawer(false);
  }

  function beforeTooltip(args: TooltipEventArgs) {
    const label = (args.target as HTMLElement).dataset.label;
    if (!dockedRef.current || !label) { args.cancel = true; return; }
    if (tooltipRef.current) tooltipRef.current.content = label;
  }

  const expanded = narrow ? drawerOpen : !collapsed;
  const toggleLabel = narrow
    ? (drawerOpen ? 'Close navigation' : 'Open navigation')
    : (collapsed ? 'Expand navigation' : 'Collapse navigation');
  const ToggleIcon = narrow ? Menu : collapsed ? PanelLeftOpen : PanelLeftClose;

  return (
    <div className="app-shell" data-nav={narrow ? 'drawer' : collapsed ? 'docked' : 'expanded'}>
      <a className="app-shell-skip" href="#app-shell-main">Skip to content</a>
      {/* No `target` (the drawer would scroll away with the page) and no `className`
          (React would rewrite `class` and drop the Sidebar's state classes). */}
      <SidebarComponent
        key={narrow ? 'narrow' : 'wide'}
        id={SIDEBAR_ID}
        type={narrow ? 'Over' : 'Push'}
        position="Left"
        width="240px"
        enableDock={!narrow}
        dockSize="64px"
        isOpen={narrow ? drawerOpen : !collapsed}
        showBackdrop={narrow}
        closeOnDocumentClick={false}
        enableGestures={narrow}
        animate={animate}
        zIndex={1001}
      >
        <nav className="app-shell-nav" aria-label="Primary">
          <div className="app-shell-brand">
            <span className="app-shell-logo" aria-hidden="true">{logo}</span>
            <span className="app-shell-brand-text">
              <strong>{appName}</strong>
              {appSubtitle ? <small>{appSubtitle}</small> : null}
            </span>
            {narrow ? (
              <ButtonComponent
                cssClass="e-flat app-shell-icon-button app-shell-close"
                type="button"
                aria-label="Close navigation"
                onClick={() => closeDrawer(true)}
              >
                <X size={18} aria-hidden="true" />
              </ButtonComponent>
            ) : null}
          </div>
          {/* windowCollision: by default the Tooltip fits itself inside its own narrow host element
              and lands on top of the icon instead of beside it. */}
          <TooltipComponent ref={tooltipRef} target=".app-shell-link" position="RightCenter" opensOn="Hover Focus"
            showTipPointer windowCollision beforeRender={beforeTooltip}>
            <ul className="app-shell-links">
              {items.map(item => {
                const Icon = item.icon;
                const current = item.id === currentId;
                return (
                  <li key={item.id}>
                    <a className="app-shell-link" href={item.href} data-label={item.label}
                      aria-current={current ? 'page' : undefined} onClick={event => onLinkClick(item.id, event)}>
                      <Icon size={20} aria-hidden="true" className="app-shell-link-icon" />
                      {/* Visually hidden when docked, never removed: it is the link's name. */}
                      <span className="app-shell-link-label">{item.label}</span>
                    </a>
                  </li>
                );
              })}
            </ul>
          </TooltipComponent>
          {footer ? <div className="app-shell-footer">{footer}</div> : null}
        </nav>
      </SidebarComponent>

      <div className="app-shell-workspace" ref={workspaceRef}>
        <AppBarComponent cssClass="app-shell-header" colorMode="Inherit" isSticky={true}>
          <div className="app-shell-header-start">
            <ButtonComponent
              id={MENU_BUTTON_ID}
              cssClass="e-flat app-shell-icon-button"
              aria-label={toggleLabel}
              aria-controls={SIDEBAR_ID}
              aria-expanded={String(expanded)}
              onClick={toggle}
            >
              <ToggleIcon size={20} aria-hidden="true" />
            </ButtonComponent>
            {headerStart}
          </div>
          <div className="e-appbar-spacer" />
          {headerEnd ? <div className="app-shell-header-end">{headerEnd}</div> : null}
        </AppBarComponent>
        <main id="app-shell-main" className="app-shell-main" tabIndex={-1}>{children}</main>
      </div>
    </div>
  );
}
