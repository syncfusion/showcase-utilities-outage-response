import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Layers, Users, Timer, ClipboardList, Zap } from 'lucide-react';
import { MapsComponent, LayersDirective, LayerDirective, MarkerDirective, MarkersDirective, MapsTooltip, Inject as MapsInject, Zoom as MapsZoom } from '@syncfusion/ej2-react-maps';
import { ChartComponent, SeriesCollectionDirective, SeriesDirective, Inject as ChartInject, RangeAreaSeries, Category, Legend, Tooltip, Crosshair, Zoom, StripLine } from '@syncfusion/ej2-react-charts';
import { AccumulationChartComponent, AccumulationSeriesCollectionDirective, AccumulationSeriesDirective, Inject as AccumInject, PieSeries, AccumulationLegend, AccumulationTooltip, AccumulationDataLabel } from '@syncfusion/ej2-react-charts';
import { ListViewComponent } from '@syncfusion/ej2-react-lists';
import { DateRangePickerComponent, PresetsDirective, PresetDirective } from '@syncfusion/ej2-react-calendars';
import { DropDownListComponent } from '@syncfusion/ej2-react-dropdowns';
import { useSession, presetDays } from '../state/session';
import { useTheme, chartThemeFrom } from '../state/themeContext';
import { palette, markerTones } from '../styles/palette';
import { addDays } from '../domain/dates';
import { count, percent, DATE_FORMAT, compactCustomers, dateLabel } from '../domain/format';
import { FilterBar, FilterField } from '../components/FilterBar';
import { ContentSkeleton } from '../components/ContentSkeleton';
import { SituationAssistant } from '../ai/SituationAssistant';
import type { AIContext } from '../ai/sampleProvider';

const CAUSES = ['Weather', 'Vegetation', 'Equipment', 'Vehicle', 'Animal', 'Underground', 'Other'];

// Communications feed entry: reads only precomputed fields on the record (ListView
// redraws its template, so it must not close over component scope).
function commEntry(props: any): JSX.Element {
  const data = props as { kindLabel: string; kindTone: string; timeLabel: string; sourceLabel: string; regionLabel: string; text: string };
  return (
    <div className="comm-entry">
      <div className="comm-entry__head">
        <span className={`status-badge status-badge--${data.kindTone}`}>{data.kindLabel}</span>
        <span className="status-badge status-badge--neutral">{data.regionLabel}</span>
        <span className="comm-entry__meta">{data.timeLabel}</span>
      </div>
      <p className="comm-entry__text">{data.text}</p>
    </div>
  );
}

export default function OverviewPage() {
  const navigate = useNavigate();
  const { fixture, incidents, filters, setFilters, filteredEvents } = useSession();
  const theme = useTheme();

  const [ready, setReady] = useState(false);
  // Heavy controls mount one frame after the theme, so the page grid keeps its
  // reserved height while the Syncfusion controls initialize.
  useEffect(() => {
    if (!theme.ready) return;
    const id = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(id);
  }, [theme.ready]);

  // KPIs follow the reporting scope. filteredEvents already applies region, cause,
  // and period; crews and incidents are not events, so they are scoped here.
  const days = presetDays(filters.preset);
  const windowStart = -days + 1;
  const activeEvents = useMemo(() => filteredEvents.filter(event => event.status === 'active'), [filteredEvents]);
  const customersOut = useMemo(() => activeEvents.reduce((sum, event) => sum + event.customersOut, 0), [activeEvents]);
  const scopedCrews = useMemo(
    () => fixture.crews.filter(crew => filters.region === 'all' || crew.region === filters.region),
    [fixture.crews, filters.region],
  );
  const crewsCommitted = scopedCrews.filter(crew => crew.state !== 'standby').length;
  const ETR_TARGET_HOURS = 6;
  const withinTarget = useMemo(() => {
    const now = Date.now();
    return activeEvents.filter(event => {
      const reported = addDays(new Date(), event.reportedDayOffset).getTime() + event.reportedHour * 3600000;
      return reported + event.etrHoursFromReport * 3600000 <= now + ETR_TARGET_HOURS * 3600000;
    }).length;
  }, [activeEvents]);
  const etrHealth = activeEvents.length ? withinTarget / activeEvents.length : 1;
  const scopedIncidents = useMemo(() => incidents.filter(incident => {
    if (filters.region !== 'all' && incident.region !== filters.region) return false;
    if (incident.reportedDayOffset < windowStart) return false;
    if (filters.cause !== 'all') {
      const event = fixture.events.find(item => item.id === incident.eventId);
      if (!event || event.cause !== filters.cause) return false;
    }
    return true;
  }), [incidents, filters.region, filters.cause, windowStart, fixture.events]);
  const openIncidents = scopedIncidents.filter(incident => incident.column !== 'restored');

  const regions = fixture.regions;
  const scopeLabel = `${filters.preset === '24h' ? 'the last 24 hours' : filters.preset === '7d' ? 'the last 7 days' : 'the last 30 days'}${filters.region !== 'all' ? `, ${filters.region}` : ''}`;
  const scopeKey = `${filters.preset}-${filters.region}-${filters.cause}`;
  // A fresh date array on every render makes the range picker fire onChange and
  // write the filters back, which cleared a region the visitor just chose.
  const periodValue = useMemo(() => [addDays(new Date(), -days + 1), new Date()], [days]);

  // Restoration trend from the history series, ending on the current day.
  // A region uses that region's own daily series so the band is not a rescaled
  // copy of the territory total. The trend always shows at least the last 7 days,
  // so the band is readable even on the 24h preset (one point alone draws as a sliver).
  // Range Area has no point.y; the tooltip reads a preformatted field.
  const trendSource = filters.region === 'all' ? fixture.history : fixture.historyByRegion[filters.region as keyof typeof fixture.historyByRegion] ?? fixture.history;
  const trendPoints = useMemo(() => trendSource.slice(-Math.max(days, 7)).map(point => {
    const label = point.dayOffset === 0 ? 'Today' : dateLabel(addDays(new Date(), point.dayOffset));
    return {
      x: label,
      out: point.customersOut,
      restored: point.customersRestored,
      tooltip: `${label}: ${count(point.customersOut)} out, ${count(point.customersRestored)} restored`,
    };
  }), [trendSource, days]);
  const chartPalette = palette(theme.theme);
  const causeData = useMemo(() => {
    const counts = new Map<string, number>();
    for (const event of filteredEvents) counts.set(event.cause, (counts.get(event.cause) ?? 0) + 1);
    // The colour travels on each point (pointColorMapping): category colours from the
    // palette module, tied to the category so reordering does not change them.
    const total = [...counts.values()].reduce((sum, n) => sum + n, 0);
    return [...counts.entries()].map(([cause, value], index) => ({
      cause, value, color: chartPalette.series[index % 8],
      // The preformatted share travels on the point: EJ2 format strings do not express it.
      share: `${Math.round((value / Math.max(total, 1)) * 100)}%`,
    })).sort((a, b) => b.value - a.value);
  }, [filteredEvents, chartPalette]);

  const assistantScope: { scopeLabel: string; context: AIContext } = { scopeLabel, context: { activeEvents: activeEvents.length, customersOut, pastEtr: activeEvents.length - withinTarget, worstRegion: null, openIncidents: openIncidents.length } };
  const mapTones = markerTones;

  // Charts know their width before they mount and re-measure when the sidebar docks
  // (the shell fires a window resize once the width transition ends) — the remount
  // key forces the SVG controls to redraw at the new width; no chart.refresh() is
  // called from the observer itself.
  const [width, setWidth] = useState(0);
  const [remount, setRemount] = useState(0);
  const chartHost = useRef<HTMLDivElement>(null);
  const mapsRef = useRef<ComponentRef<typeof MapsComponent>>(null);
  const zoomedMapKey = useRef('');
  useEffect(() => {
    const host = chartHost.current;
    if (!host) return;
    const update = () => { const w = Math.floor(host.getBoundingClientRect().width); setWidth(prev => (prev !== w ? w : prev)); };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(host);
    const remeasureMaps = () => {
      const maps = mapsRef.current as any;
      if (!maps) return;
      const element = document.getElementById('overview-map');
      if (element) maps.availableSize = { width: element.clientWidth, height: element.clientHeight };
      maps.refresh();
    };
    const onWindowResize = () => {
      // The Maps SVG keeps its pixel width; re-measure it after the new layout
      // settles (the shell's transitionend fires while width is still settling).
      window.setTimeout(remeasureMaps, 100);
      window.setTimeout(remeasureMaps, 300);
      window.setTimeout(remeasureMaps, 600);
    };
    // The Maps tile layer caches its pixel width; a real window resize (the shell
    // fires one when docking finishes) needs a refresh, not just a remount.

    window.addEventListener('resize', onWindowResize);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', onWindowResize);
    };
  }, []);

  const causeColors = useMemo(() => causeData.map((_, index) => chartPalette.series[index % 8]), [causeData, chartPalette]);



  return (
    <div className="app-page">
      <header className="app-page__header">
        <h1 className="app-page__title">Outage Command Overview</h1>
        <p className="app-page__intro">Real-time operational picture for the Northbay metro territory. All times in your local timezone.</p>
      </header>

      <FilterBar
        title="Reporting scope"
        note="Applies to every report on this page"
        chips={[
          ...(filters.region !== 'all' ? [{ label: 'Region', value: filters.region, onRemove: () => setFilters(current => ({ ...current, region: 'all' })) }] : []),
          ...(filters.cause !== 'all' ? [{ label: 'Cause', value: filters.cause, onRemove: () => setFilters(current => ({ ...current, cause: 'all' })) }] : []),
        ]}
      >
        <FilterField label="Reporting period" size="period" htmlFor="overview-period">
          <DateRangePickerComponent
            id="overview-period"
            format={DATE_FORMAT}
            value={periodValue}
            onChange={(args: any) => {
              const start = args.startDate ?? args.value?.[0];
              const end = args.endDate ?? args.value?.[1];
              if (!start || !end) return;
              const span = Math.round((end.getTime() - start.getTime()) / 86400000) + 1;
              const preset = span <= 1 ? '24h' : span <= 7 ? '7d' : '30d';
              setFilters(current => current.preset === preset ? current : { ...current, preset });
            }}
          >
            <PresetsDirective>
              <PresetDirective label="Last 24 hours" start={addDays(new Date(), 0)} end={addDays(new Date(), 0)} />
              <PresetDirective label="Last 7 days" start={addDays(new Date(), -6)} end={addDays(new Date(), 0)} />
              <PresetDirective label="Last 30 days" start={addDays(new Date(), -29)} end={addDays(new Date(), 0)} />
            </PresetsDirective>
          </DateRangePickerComponent>
        </FilterField>
        <FilterField label="Region" size="select" htmlFor="overview-region">
          <DropDownListComponent
            id="overview-region"
            dataSource={[{ text: 'All', value: 'all' }, ...regions.map(r => ({ text: r, value: r }))]}
            fields={{ text: 'text', value: 'value' }}
            value={filters.region}
            change={(args: any) => {
              const region = typeof args.value === 'string' ? args.value : args.itemData?.value;
              if (typeof region !== 'string') return;
              setFilters(current => current.region === region ? current : { ...current, region });
            }}
          />
        </FilterField>
      </FilterBar>

      <div className="report-grid">
        <KpiCard
          label="Customers out" value={compactCustomers(customersOut)}
          note={`${count(customersOut)} customers across ${count(activeEvents.length)} active ${activeEvents.length === 1 ? "event" : "events"}`}
          tone={customersOut > 3000 ? 'danger' : customersOut > 1000 ? 'warning' : 'success'}
          icon={<Users size={20} aria-hidden="true" />}
          onClick={() => navigate('/outages')}
          actionLabel="Review the outage event register"
        />
        <KpiCard
          label="Crews committed" value={count(crewsCommitted)}
          note={filters.region === 'all'
            ? `of ${count(fixture.crews.length)} crews are dispatched, on site or restoring`
            : `of ${count(scopedCrews.length)} ${filters.region} crews are dispatched, on site or restoring`}
          tone="info" icon={<Users size={20} aria-hidden="true" />}
          onClick={() => navigate('/dispatch')}
          actionLabel="Coordinate crew dispatch"
        />
        <KpiCard
          label="ETR health" value={percent(etrHealth)}
          note={`share of active events within the ${ETR_TARGET_HOURS}-hour restoration target`}
          tone={etrHealth >= 0.8 ? 'success' : etrHealth >= 0.6 ? 'warning' : 'danger'}
          icon={<Timer size={20} aria-hidden="true" />}
        />
        <KpiCard
          label="Open incidents" value={count(openIncidents.length)}
          note={`${count(scopedIncidents.filter(i => i.column === 'triage').length)} in triage · ${count(scopedIncidents.filter(i => i.column === 'assigned').length)} assigned · ${count(scopedIncidents.filter(i => i.column === 'in-progress').length)} in progress`}
          tone="neutral" icon={<ClipboardList size={20} aria-hidden="true" />}
          onClick={() => navigate('/outages')}
          actionLabel="Open the incident board"
        />
      </div>

      <section className="e-card panel-card" aria-label="Outage map">
        <div className="e-card-header"><div className="e-card-header-caption"><div className="e-card-header-title">Outage map — affected assets and crews</div></div></div>
        <div className="e-card-content">
          <div className="map-layout">
            <div className="map-layout__map">
            {ready ? (
              <MapsComponent
                key={`map-${theme.theme}-${scopeKey}`}
                ref={mapsRef}
                id="overview-map"
                width="100%"
                background="transparent"
                centerPosition={{ latitude: 37.776, longitude: -122.42 }}
                zoomSettings={{ enable: true, shouldZoomInitially: true, minZoom: 1, maxZoom: 16, zoomFactor: 12 }}
                loaded={(args: any) => {
                  const maps = args.maps;
                  // The tile layer opens on tile level 1 (world) even with a zoomFactor set;
                  // shouldZoomInitially only re-frames after the first interactive zoom. Apply
                  // the initial zoom once here so the map opens on the Northbay territory,
                  // then lock zoom-out at that view (standards: "Maps: frame the data").
                  const mapKey = `${theme.theme}-${scopeKey}`;
                  if (zoomedMapKey.current !== mapKey) {
                    zoomedMapKey.current = mapKey;
                    const target = maps.staticMapZoom - 1;
                    if (maps.tileZoomLevel < target && typeof maps.zoomModule?.performZoomingByToolBar === 'function') {
                      for (let i = maps.tileZoomLevel; i < target; i++) maps.zoomModule.performZoomingByToolBar('zoomin', 10);
                      maps.refresh();
                    }
                  }
                  maps.zoomSettings.minZoom = maps.tileZoomLevel;
                }}
              >
                <MapsInject services={[MapsTooltip, MapsZoom]} />
                <LayersDirective>
                  <LayerDirective
                    urlTemplate="https://tile.openstreetmap.org/level/tileX/tileY.png"
                    {...({ clusterSettings: { allowClustering: true, allowClusterExpand: true, fill: mapTones.neutral, labelStyle: { color: chartPalette.neutral } } } as any)}
                  >
                    <MarkersDirective>
                      <MarkerDirective
                        visible
                        shape="Circle"
                        colorValuePath="color"
                        widthValuePath="size"
                        heightValuePath="size"
                        dataSource={filteredEvents.filter(e => e.status === 'active' || e.status === 'restoring').map(event => ({
                          name: `${event.region} — ${event.cause} (P${event.priority === 'P1' ? 1 : event.priority === 'P2' ? 2 : 3})`,
                          latitude: fixture.assets.find(a => a.id === event.assetId)!.latitude,
                          longitude: fixture.assets.find(a => a.id === event.assetId)!.longitude,
                          color: event.priority === 'P1' ? mapTones.danger : event.priority === 'P2' ? mapTones.warning : mapTones.info,
                          size: event.priority === 'P1' ? 18 : event.priority === 'P2' ? 14 : 10,
                        }))}
                      />
                    </MarkersDirective>
                  </LayerDirective>
                </LayersDirective>
              </MapsComponent>
            ) : <ContentSkeleton lines={4} />}
            </div>
            <ListViewComponent
              id="region-list"
              key={`regions-${scopeKey}`}
              dataSource={regions.map(region => ({ text: `${region} — ${count(fixture.events.filter(e => e.status === 'active' && e.region === region && e.reportedDayOffset >= windowStart && (filters.cause === 'all' || e.cause === filters.cause)).length)} active`, id: region }))}
              fields={{ id: 'id', text: 'text' }}
              cssClass="feed-list"
              select={(args: any) => {
                const region = String(args.text ?? '').split(' — ')[0];
                if (!region) return;
                setFilters(current => current.region === region ? current : { ...current, region });
              }}
            />
          </div>
          <p className="map-credit">© OpenStreetMap contributors. Numbers on grouped markers count nearby events.</p>
        </div>
      </section>

      <div className="report-grid report-grid--charts">
        <div className="span-3 e-card panel-card" ref={chartHost} aria-label="Restoration trend">
          <div className="e-card-header"><div className="e-card-header-caption"><div className="e-card-header-title">Restoration trend — customers out vs restored</div><div className="e-card-header-sub-title">{scopeLabel}</div></div></div>
          <div className="e-card-content">
            {ready && width > 0 ? (
              <ChartComponent
                key={`trend-${theme.theme}-${scopeKey}-${remount}`}
                width="100%"
                height="320px"
                theme={chartThemeFrom(theme.theme)}
                legendSettings={{ visible: true, position: 'Bottom', padding: 16 }}
                crosshair={{ enable: true }}
                primaryXAxis={{ valueType: 'Category', title: 'Day', labelIntersectAction: 'Rotate45' }}
                primaryYAxis={{ labelFormat: 'N0', title: 'Customers', stripLines: [{ visible: true, start: 3000, end: 3000, color: chartPalette.reference, dashArray: '6 4', text: 'Storm target' }] }}
                tooltip={{ enable: true, header: '', format: '${point.tooltip}' }}
              >
                <ChartInject services={[RangeAreaSeries, Category, Legend, Tooltip, Crosshair, Zoom, StripLine]} />
                {/* The series lives in a SeriesCollectionDirective: a bare SeriesDirective
                    renders as an unnamed default series with no dataSource, leaving the
                    chart frame empty (verified with a chart-probe: type Line, dataSource null). */}
                <SeriesCollectionDirective>
                  <SeriesDirective
                    type="RangeArea"
                    name="Customers affected band"
                    xName="x"
                    high="out"
                    low="restored"
                    tooltipMappingName="tooltip"
                    opacity={0.45}
                    border={{ width: 2, color: chartPalette.series[0] }}
                    fill={chartPalette.series[0]}
                    dataSource={trendPoints}
                  />
                </SeriesCollectionDirective>
              </ChartComponent>
            ) : <ContentSkeleton lines={5} />}
          </div>
        </div>
        <section className="e-card panel-card cause-chart" aria-label="Cause mix">
          <div className="e-card-header"><div className="e-card-header-caption"><div className="e-card-header-title">Outage causes</div><div className="e-card-header-sub-title">Filtered events by cause</div></div></div>
          <div className="e-card-content">
            {ready && width > 0 ? (
              <AccumulationChartComponent
                key={`cause-${theme.theme}-${scopeKey}-${remount}`}
                width="100%"
                height="320px"
                enableSmartLabels
                theme={chartThemeFrom(theme.theme)}
                legendSettings={{ visible: true, position: 'Bottom', textWrap: 'Wrap', maximumLabelWidth: 140, padding: 16, alignment: 'Center' }}
                tooltip={{ enable: true, format: '${point.x}: <b>${point.y}</b> events' }}
              >
                <AccumInject services={[PieSeries, AccumulationLegend, AccumulationTooltip, AccumulationDataLabel]} />
                <AccumulationSeriesCollectionDirective>
                  <AccumulationSeriesDirective type="Pie" name="Events by cause" xName="cause" yName="value" pointColorMapping="color" dataSource={causeData} dataLabel={{ visible: true, position: 'Outside', name: 'share', connectorStyle: { length: '12px' }, font: { fontWeight: '650' } }} />
                </AccumulationSeriesCollectionDirective>
              </AccumulationChartComponent>
            ) : <ContentSkeleton lines={5} />}
          </div>
        </section>
      </div>

      <section className="e-card panel-card" aria-label="Communications feed">
        <div className="e-card-header"><div className="e-card-header-caption"><div className="e-card-header-title">Operational communications</div><div className="e-card-header-sub-title">Alerts and updates</div></div></div>
        <div className="e-card-content">
          <ListViewComponent
            id="communications-list"
            key={`comms-${scopeKey}`}
            cssClass="feed-list comm-feed"
            dataSource={fixture.communications.filter(entry => (filters.region === 'all' || entry.region === filters.region) && entry.dayOffset >= windowStart).map(entry => (Object.assign({ id: entry.id, text: entry.text }, {
              kindLabel: entry.kind === 'alert' ? 'Alert' : entry.kind === 'update' ? 'Update' : entry.kind === 'eta' ? 'ETA' : 'All clear',
              kindTone: entry.kind === 'alert' ? 'danger' : entry.kind === 'update' ? 'info' : entry.kind === 'eta' ? 'warning' : 'success',
              regionLabel: entry.region,
              sourceLabel: entry.source,
              timeLabel: entry.dayOffset === 0 ? 'Today ' + String(entry.hour).padStart(2, '0') + ':00' : '-' + Math.abs(entry.dayOffset) + 'd ' + String(entry.hour).padStart(2, '0') + ':00',
            })))}
            fields={{ id: 'id', text: 'text' }}
            template={commEntry as any}
          />
        </div>
      </section>

      <SituationAssistant scope={assistantScope} />
    </div>
  );
}

function KpiCard({ label, value, note, tone, icon, onClick, actionLabel }: {
  label: string; value: string; note: string; tone: 'success' | 'warning' | 'danger' | 'info' | 'neutral';
  icon: React.ReactNode; onClick?: () => void; actionLabel?: string;
}) {
  const content = (
    <>
      <div className="e-card-header"><div className="e-card-header-caption">
        <div className="e-card-header-title">{label}</div>
        <span className={`kpi-icon kpi-icon--${tone}`} aria-hidden="true">{icon}</span>
      </div></div>
      <div className="e-card-content">
        <div className="kpi-value">{value}</div>
        <div className="kpi-note">{note}</div>
      </div>
    </>
  );
  if (onClick) {
    return (
      <section
        className={`e-card kpi-card kpi-card--action ${tone}`}
        role="button"
        tabIndex={0}
        aria-label={actionLabel}
        onClick={onClick}
        onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onClick(); } }}
      >
        {content}
      </section>
    );
  }
  return <section className={`e-card kpi-card ${tone}`}>{content}</section>;
}
