// One current session model. The fixture is generated on open from the browser clock;
// customer browser persistence saves only a private overlay of edits under a versioned
// key (bumped when the sample shape changes, removing the old key).
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { buildFixture, type Fixture } from '../data/fixture';
import type { Incident, IncidentColumn, OutageEvent } from '../domain/types';
import { addDays } from '../domain/dates';

const STORAGE_KEY = 'northbay-outage-session_v1';

export interface SharedFilters {
  preset: '24h' | '7d' | '30d';
  region: string; // 'all' or region name
  cause: string;  // 'all' or cause name
}

export const DEFAULT_FILTERS: SharedFilters = { preset: '24h', region: 'all', cause: 'all' };

export function presetDays(preset: SharedFilters['preset']): number {
  return preset === '24h' ? 1 : preset === '7d' ? 7 : 30;
}

interface Overlay {
  incidentColumns: Record<string, IncidentColumn>;
}

function loadOverlay(): Overlay {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { incidentColumns: {} };
    const parsed = JSON.parse(raw) as Overlay;
    return { incidentColumns: parsed.incidentColumns ?? {} };
  } catch { return { incidentColumns: {} }; }
}

function useSessionModel() {
  // The fixture resolves whole-day offsets against this moment, so displayed dates
  // always follow the day the page opens, never a frozen calendar year.
  const [fixture] = useState<Fixture>(() => buildFixture(new Date()));
  const [filters, setFilters] = useState<SharedFilters>(DEFAULT_FILTERS);
  const [overlay] = useState<Overlay>(loadOverlay);

  const incidents = useMemo<Incident[]>(() => fixture.incidents.map(incident => {
    const column = overlay.incidentColumns[incident.id];
    return column ? { ...incident, column } : incident;
  }), [fixture.incidents, overlay]);

  const periodStart = useMemo(() => addDays(new Date(), -presetDays(filters.preset) + 1), [filters.preset]);

  const filteredEvents = useMemo<OutageEvent[]>(() => fixture.events.filter(event => {
    if (filters.region !== 'all' && event.region !== filters.region) return false;
    if (filters.cause !== 'all' && event.cause !== filters.cause) return false;
    if (event.reportedDayOffset < -presetDays(filters.preset) + 1) return false;
    return true;
  }), [fixture.events, filters]);

  return { fixture, incidents, filters, setFilters, filteredEvents, periodStart };
}

type SessionModel = ReturnType<typeof useSessionModel>;
const SessionContext = createContext<SessionModel | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const model = useSessionModel();
  return <SessionContext.Provider value={model}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionModel {
  const model = useContext(SessionContext);
  if (!model) throw new Error('useSession requires SessionProvider');
  return model;
}
