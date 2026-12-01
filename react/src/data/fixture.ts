// Deterministic synthetic fixture for the Northbay Utility outage scenario.
// Every date is a whole-day offset from new Date() at the moment the page opens:
// history uses negative offsets, the live storm scenario is day 0, forward data
// uses positive offsets. No calendar-date literal exists in this file or its output.
import type {
  Communication, Crew, DailyHistoryPoint, GridAsset, Incident, OutageEvent, RegionName, RestorationTask, Shift,
} from '../domain/types';

// A tiny deterministic generator (no Math.random): the same page-open day yields the
// same records, so tests can assert exact counts and totals.
function seeded(seed: number) {
  let state = seed >>> 0 || 1;
  return () => {
    state ^= state << 13; state >>>= 0;
    state ^= state >> 17;
    state ^= state << 5; state >>>= 0;
    return state / 0xffffffff;
  };
}

const REGIONS: RegionName[] = ['Northbay East', 'Northbay West', 'Harbor District', 'Cedar Valley'];

// 30 grid assets across the metro territory (the Northbay coastal metro area).
const ASSET_BASES = [
  { name: 'Eastside Substation', type: 'Substation', region: 0, lat: 37.784, lng: -122.402 },
  { name: 'Lakeshore Feeder', type: 'Feeder', region: 0, lat: 37.789, lng: -122.395 },
  { name: 'Grand Ave Transformer', type: 'Transformer', region: 0, lat: 37.793, lng: -122.408 },
  { name: 'Foothill Pole Line', type: 'Pole', region: 0, lat: 37.771, lng: -122.417 },
  { name: 'Ridgeline Substation', type: 'Substation', region: 0, lat: 37.766, lng: -122.431 },
  { name: 'Westgate Substation', type: 'Substation', region: 1, lat: 37.772, lng: -122.441 },
  { name: 'Presidio Feeder', type: 'Feeder', region: 1, lat: 37.781, lng: -122.452 },
  { name: 'Cliffside Transformer', type: 'Transformer', region: 1, lat: 37.788, lng: -122.464 },
  { name: 'Seacliff Pole Line', type: 'Pole', region: 1, lat: 37.778, lng: -122.475 },
  { name: 'Sunset Feeder', type: 'Feeder', region: 1, lat: 37.769, lng: -122.469 },
  { name: 'Harbor Substation', type: 'Substation', region: 2, lat: 37.791, lng: -122.386 },
  { name: 'Pier 9 Transformer', type: 'Transformer', region: 2, lat: 37.796, lng: -122.391 },
  { name: 'Wharf Feeder', type: 'Feeder', region: 2, lat: 37.799, lng: -122.398 },
  { name: 'Dockside Pole Line', type: 'Pole', region: 2, lat: 37.803, lng: -122.389 },
  { name: 'Channel Feeder', type: 'Feeder', region: 2, lat: 37.794, lng: -122.379 },
  { name: 'Cedar Substation', type: 'Substation', region: 3, lat: 37.754, lng: -122.421 },
  { name: 'Mill Creek Feeder', type: 'Feeder', region: 3, lat: 37.748, lng: -122.429 },
  { name: 'Highland Transformer', type: 'Transformer', region: 3, lat: 37.743, lng: -122.438 },
  { name: 'Orchard Pole Line', type: 'Pole', region: 3, lat: 37.759, lng: -122.433 },
  { name: 'Canyon Feeder', type: 'Feeder', region: 3, lat: 37.737, lng: -122.446 },
  { name: 'Northbay East Feeder 2', type: 'Feeder', region: 0, lat: 37.782, lng: -122.424 },
  { name: 'Lakeside Pole Line', type: 'Pole', region: 0, lat: 37.776, lng: -122.429 },
  { name: 'Westfield Transformer', type: 'Transformer', region: 1, lat: 37.765, lng: -122.455 },
  { name: 'Grove Feeder', type: 'Feeder', region: 1, lat: 37.759, lng: -122.462 },
  { name: 'Marina Feeder', type: 'Feeder', region: 2, lat: 37.807, lng: -122.406 },
  { name: 'Bayview Transformer', type: 'Transformer', region: 2, lat: 37.786, lng: -122.372 },
  { name: 'Summit Feeder', type: 'Feeder', region: 3, lat: 37.731, lng: -122.452 },
  { name: 'Pine Hollow Pole Line', type: 'Pole', region: 3, lat: 37.752, lng: -122.441 },
  { name: 'Eastport Substation', type: 'Substation', region: 0, lat: 37.762, lng: -122.412 },
  { name: 'Riverbend Feeder', type: 'Feeder', region: 3, lat: 37.726, lng: -122.459 },
] as const;

export function buildFixture(now: Date = new Date()) {
  const random = seeded(0x4e4f5254); // 'NORT'
  const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)];

  const assets: GridAsset[] = ASSET_BASES.map((base, index) => ({
    id: `asset-${String(index + 1).padStart(3, '0')}`,
    name: base.name,
    type: base.type,
    region: REGIONS[base.region],
    latitude: base.lat + (random() - 0.5) * 0.004,
    longitude: base.lng + (random() - 0.5) * 0.004,
    health: 55 + Math.floor(random() * 45),
    lastInspectionDayOffset: -(3 + Math.floor(random() * 87)),
  }));

  const causes = ['Weather', 'Vegetation', 'Equipment', 'Vehicle', 'Animal', 'Underground', 'Other'] as const;
  const events: OutageEvent[] = [];
  // Day-0 events (active, restoring, planned) walk the four regions in turn so the
  // default 24-hour register is not a single territory. Restored events stay in the past.
  let todayRegion = 0;
  for (let index = 0; index < 18; index++) {
    const active = index < 6;
    const restoring = index >= 6 && index < 10;
    const planned = index >= 15;
    const onToday = active || restoring || planned;
    const regionIndex = onToday ? (todayRegion++ % REGIONS.length) : (index % REGIONS.length);
    const pool = assets.filter(asset => asset.region === REGIONS[regionIndex]);
    const asset = pool[Math.floor(index / REGIONS.length) % pool.length];
    const reportedDayOffset = onToday ? 0 : -(1 + Math.floor(random() * 29));
    events.push({
      id: `EVT-${String(index + 1).padStart(3, '0')}`,
      assetId: asset.id,
      cause: causes[index % causes.length],
      priority: index % 5 === 0 ? 'P1' : index % 3 === 0 ? 'P2' : 'P3',
      customersOut: active ? 180 + Math.floor(random() * 2200) : restoring ? 40 + Math.floor(random() * 400) : 20 + Math.floor(random() * 300),
      status: active ? 'active' : restoring ? 'restoring' : planned ? 'planned' : 'restored',
      reportedDayOffset,
      reportedHour: 5 + Math.floor(random() * 16),
      etrHoursFromReport: 2 + Math.floor(random() * 10),
      region: asset.region,
      note: `${asset.name} affected; crew coordination in progress.`,
    });
  }

  const crews: Crew[] = Array.from({ length: 12 }, (_, index) => ({
    id: `crew-${String(index + 1).padStart(2, '0')}`,
    name: `Crew ${index + 1} · ${['Line', 'Vegetation', 'Substation', 'Assessment'][index % 4]}`,
    specialty: (['Line', 'Vegetation', 'Substation', 'Assessment'] as const)[index % 4],
    region: REGIONS[index % 4],
    state: index < 4 ? 'restoring' : index < 7 ? 'on site' : index < 9 ? 'en route' : 'standby',
  }));

  const shifts: Shift[] = [];
  let shiftIndex = 0;
  for (const crew of crews) {
    for (let day = -1; day <= 7; day++) {
      if (random() < 0.55) continue; // not every crew works every day
      const startHour = 6 + Math.floor(random() * 4);
      shifts.push({
        id: `shift-${String(++shiftIndex).padStart(3, '0')}`,
        crewId: crew.id,
        dayOffset: day,
        startHour,
        endHour: startHour + 8 + Math.floor(random() * 2),
        assignment: random() < 0.6 ? `EVT-${String(1 + Math.floor(random() * 14)).padStart(3, '0')}` : 'patrol',
        note: `${crew.specialty} shift in ${crew.region}`,
      });
    }
  }

  const incidents: Incident[] = Array.from({ length: 24 }, (_, index) => {
    const event = events[index % events.length];
    return {
      id: `inc-${String(index + 1).padStart(3, '0')}`,
      eventId: event.id,
      column: (['triage', 'assigned', 'in-progress', 'restored'] as const)[index % 4],
      severity: index % 6 === 0 ? 'critical' : index % 3 === 0 ? 'high' : 'routine',
      region: event.region,
      customersOut: event.customersOut,
      reportedDayOffset: -(Math.floor(random() * 7)),
      note: event.note,
    };
  });

  // Restoration plan: 6 jobs today, 4 around it; each job's tasks run finish-to-start.
  const restoration: RestorationTask[] = [];
  const jobRegions = [0, 1, 2, 3, 0, 2, 1, 3, 0, 3];
  for (let job = 1; job <= 10; job++) {
    const day = job <= 6 ? 0 : job <= 8 ? -1 : 1;
    const baseHour = 6 + (job % 4) * 2;
    const jobId = `job-${String(job).padStart(2, '0')}`;
    const steps = [
      { name: 'Isolate and assess', hours: 2, progress: 1 },
      { name: 'Clear vegetation / damage', hours: 3, progress: job <= 6 ? 0.6 : 0 },
      { name: 'Repair or replace asset', hours: 4, progress: job <= 4 ? 0.3 : 0 },
      { name: 'Energize and verify', hours: 1.5, progress: 0 },
    ];
    steps.forEach((step, stepIndex) => {
      restoration.push({
        id: `${jobId}-${stepIndex + 1}`,
        jobId,
        name: step.name,
        eventId: `EVT-${String(((job * 2 + stepIndex) % 14) + 1).padStart(3, '0')}`,
        crewId: crews[(job + stepIndex) % crews.length].id,
        startDayOffset: day,
        startHour: baseHour + stepIndex * 3,
        durationHours: step.hours,
        progress: step.progress,
        predecessor: stepIndex === 0 ? null : `${jobId}-${stepIndex}`,
      });
    });
  }

  const communications: Communication[] = Array.from({ length: 10 }, (_, index) => ({
    id: `comm-${String(index + 1).padStart(3, '0')}`,
    kind: (['alert', 'update', 'eta', 'all-clear'] as const)[index % 4],
    dayOffset: -Math.floor(index / 3),
    hour: 6 + (index % 12),
    source: index % 2 === 0 ? 'Grid Control' : 'Field Ops',
    region: REGIONS[index % 4],
    text: [
      'Storm watch upgraded for the metro area; all standby crews on 30-minute call.',
      'Crew 3 restored Lakeshore Feeder; 240 customers back online.',
      'ETA revised for Harbor Substation switch work; expecting completion within the hour.',
      'All-clear issued for Cedar Valley pole line; patrols stand down.',
    ][index % 4],
  }));

  // Daily history: the storm builds over the last 30 days and recovers toward today.
  // Territory totals are drawn first. Each region then takes a different share of
  // that day (a separate wave), so the overview trend changes shape when a region
  // is selected while the all-regions series stays the territory total.
  const historyByRegion: Record<RegionName, DailyHistoryPoint[]> = {
    'Northbay East': [],
    'Northbay West': [],
    'Harbor District': [],
    'Cedar Valley': [],
  };
  const history: DailyHistoryPoint[] = Array.from({ length: 30 }, (_, index) => {
    const dayOffset = index - 29;
    const stormPeak = 5200;
    const shaped = Math.sin((index / 29) * Math.PI) * 0.9 + 0.1;
    const customersOut = Math.max(0, Math.round(stormPeak * shaped * (0.8 + random() * 0.4)));
    const customersRestored = Math.round(customersOut * (0.25 + random() * 0.5));
    const weights = REGIONS.map((_, regionIndex) => {
      const wave = 0.55 + 0.45 * Math.sin((index / 29) * Math.PI * (regionIndex + 1) + regionIndex);
      return 0.25 + wave * (0.35 + random());
    });
    const weightSum = weights.reduce((sum, weight) => sum + weight, 0);
    let outLeft = customersOut;
    let restoredLeft = customersRestored;
    REGIONS.forEach((region, regionIndex) => {
      const last = regionIndex === REGIONS.length - 1;
      const share = weights[regionIndex] / weightSum;
      const out = last ? outLeft : Math.min(outLeft, Math.max(0, Math.round(customersOut * share)));
      const restored = Math.min(out, last ? restoredLeft : Math.min(restoredLeft, Math.max(0, Math.round(customersRestored * share))));
      outLeft -= out;
      restoredLeft -= restored;
      historyByRegion[region].push({ dayOffset, customersOut: out, customersRestored: restored });
    });
    return { dayOffset, customersOut, customersRestored };
  });

  return { assets, events, crews, shifts, incidents, restoration, communications, history, historyByRegion, regions: REGIONS };
}

export type Fixture = ReturnType<typeof buildFixture>;
