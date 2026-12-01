// Domain types for the outage-response scenario. Erasable TypeScript only (no enums).
// Every record carries whole-day offsets from the day the page opens; the store
// resolves them to dates once, so a saved session never freezes last year's dates.

export type RegionName = 'Northbay East' | 'Northbay West' | 'Harbor District' | 'Cedar Valley';
export type OutageCause = 'Weather' | 'Vegetation' | 'Equipment' | 'Vehicle' | 'Animal' | 'Underground' | 'Other';
export type EventPriority = 'P1' | 'P2' | 'P3';
export type EventStatus = 'active' | 'restoring' | 'restored' | 'planned';
export type CrewSpecialty = 'Line' | 'Vegetation' | 'Substation' | 'Assessment';
export type CrewState = 'standby' | 'en route' | 'on site' | 'restoring';
export type IncidentColumn = 'triage' | 'assigned' | 'in-progress' | 'restored';
export type IncidentSeverity = 'critical' | 'high' | 'routine';

export interface GridAsset {
  id: string; name: string; type: 'Substation' | 'Feeder' | 'Transformer' | 'Pole';
  region: RegionName; latitude: number; longitude: number; health: number; // 0-100
  lastInspectionDayOffset: number;
}

export interface OutageEvent {
  id: string; assetId: string; cause: OutageCause; priority: EventPriority;
  customersOut: number; status: EventStatus;
  reportedDayOffset: number; reportedHour: number; // hour within the resolved day
  etrHoursFromReport: number; // restoration estimate
  region: RegionName; note: string;
}

export interface Crew {
  id: string; name: string; specialty: CrewSpecialty; region: RegionName; state: CrewState;
}

export interface Shift {
  id: string; crewId: string; dayOffset: number; // -1..+7
  startHour: number; endHour: number; assignment: string; // event id or 'patrol'/'standby'
  note: string;
}

export interface Incident {
  id: string; eventId: string; column: IncidentColumn; severity: IncidentSeverity;
  region: RegionName; customersOut: number; reportedDayOffset: number; note: string;
}

export interface RestorationTask {
  id: string; jobId: string; name: string; eventId: string; crewId: string;
  startDayOffset: number; startHour: number; durationHours: number;
  progress: number; // 0..1
  predecessor: string | null; // finish-to-start, by task id
  children?: RestorationTask[];
}

export interface Communication {
  id: string; kind: 'alert' | 'update' | 'eta' | 'all-clear';
  dayOffset: number; hour: number; source: string; region: RegionName; text: string;
}

export interface DailyHistoryPoint {
  dayOffset: number; customersOut: number; customersRestored: number;
}
