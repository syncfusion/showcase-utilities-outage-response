// Assets & Outage Events: a Syncfusion Tab switches the page's two views — the outage-event
// register (DataGrid, the page's primary control) and the Incident Board (Kanban workflow).
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { TabComponent, TabItemsDirective, TabItemDirective } from '@syncfusion/ej2-react-navigations';
import {
  GridComponent, ColumnsDirective, ColumnDirective, Inject as GridInject,
  Group, Aggregate, AggregatesDirective, AggregateDirective, AggregateColumnsDirective, AggregateColumnDirective, Filter, Search, Toolbar,
} from '@syncfusion/ej2-react-grids';
import {
  KanbanComponent, ColumnsDirective as KanbanColumnsDirective, ColumnDirective as KanbanColumnDirective,
  Inject as KanbanInject,
} from '@syncfusion/ej2-react-kanban';
import { DropDownListComponent } from '@syncfusion/ej2-react-dropdowns';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { DateRangePickerComponent, PresetsDirective, PresetDirective } from '@syncfusion/ej2-react-calendars';
import { useSession, presetDays } from '../state/session';
import { addDays } from '../domain/dates';
import { count, DATE_FORMAT } from '../domain/format';
import { FilterBar, FilterField } from '../components/FilterBar';
import { SituationAssistant } from '../ai/SituationAssistant';
import type { AIContext } from '../ai/sampleProvider';

const STATUS_TONES: Record<string, string> = {
  active: 'danger', restoring: 'info', restored: 'success', planned: 'neutral',
};

// Module-level card template: reads only precomputed fields on the record (the board
// redraws templates; a closure over component scope is not reachable there).
function incidentCard(props: any): JSX.Element {
  const data = props as {
    id: string; severityTone: string; severityLabel: string;
    priority: string; priorityTone: string; cause: string;
    mainLabel: string; reportedLabel: string; customersLabel: string; etrLabel: string; note: string;
  };
  return (
    <div className="incident-entry" data-id={data.id}>
      <div className="incident-entry__badges">
        <span className={`status-badge status-badge--${data.severityTone}`}>{data.severityLabel}</span>
        <span className={`status-badge status-badge--${data.priorityTone}`}>{data.priority}</span>
        <span className="status-badge status-badge--info">{data.cause}</span>
      </div>
      <strong className="incident-entry__label">{data.mainLabel}</strong>
      <span className="incident-entry__customers">{data.customersLabel}</span>
      <span className="incident-entry__meta">{data.etrLabel} · reported {data.reportedLabel}</span>
      <p className="incident-entry__note">{data.note}</p>
    </div>
  );
}

export default function OutagesPage() {
  const navigate = useNavigate();
  const { fixture, incidents, filters, setFilters, filteredEvents } = useSession();
  const days = presetDays(filters.preset);

  const gridEvents = useMemo(() => filteredEvents.map(event => ({
    ...event,
    reported: addDays(new Date(), event.reportedDayOffset),
    customersLabel: count(event.customersOut),
  })), [filteredEvents]);

  const boardIncidents = useMemo(() => incidents.map(incident => {
    const event = fixture.events.find(e => e.id === incident.eventId)!;
    const priority = event?.priority ?? 'P3';
    return {
      ...incident,
      severityTone: incident.severity === 'critical' ? 'danger' : incident.severity === 'high' ? 'warning' : 'neutral',
      severityLabel: incident.severity === 'critical' ? 'Critical' : incident.severity === 'high' ? 'High' : 'Routine',
      priority,
      priorityTone: priority === 'P1' ? 'danger' : priority === 'P2' ? 'warning' : 'neutral',
      cause: event?.cause ?? 'Other',
      mainLabel: event ? fixture.assets.find(a => a.id === event.assetId)?.name ?? incident.eventId : incident.eventId,
      reportedLabel: `${Math.abs(incident.reportedDayOffset)} day(s) ago`,
      customersLabel: `${count(incident.customersOut)} customers out`,
      etrLabel: event ? `ETR ${event.etrHoursFromReport}h` : 'ETR —',
    };
  }), [incidents, fixture]);

  // Session-only tab persistence.
  const [activeTab, setActiveTab] = useState<number>(() => sessionStorage.getItem('outages-tab') === 'board' ? 1 : 0);
  useEffect(() => { sessionStorage.setItem('outages-tab', activeTab === 1 ? 'board' : 'events'); }, [activeTab]);

  const assistantScope: { scopeLabel: string; context: AIContext } = { scopeLabel: 'the filtered event register', context: { activeEvents: filteredEvents.length, customersOut: filteredEvents.reduce((sum, e) => sum + e.customersOut, 0), pastEtr: 0, worstRegion: null, openIncidents: incidents.filter(i => i.column !== 'restored').length } };

  return (
    <div className="app-page">
      <header className="app-page__header">
        <h1 className="app-page__title">Assets &amp; Outage Events</h1>
        <p className="app-page__intro">The outage-event register and the incident workflow board share one filtered view of the session.</p>
      </header>

      <FilterBar
        title="Reporting scope"
        note="Applies to the register, the board and every chart"
        chips={[
          ...(filters.region !== 'all' ? [{ label: 'Region', value: filters.region, onRemove: () => setFilters({ ...filters, region: 'all' }) }] : []),
          ...(filters.cause !== 'all' ? [{ label: 'Cause', value: filters.cause, onRemove: () => setFilters({ ...filters, cause: 'all' }) }] : []),
        ]}
      >
        <FilterField label="Reporting period" size="period" htmlFor="outages-period">
          <DateRangePickerComponent
            id="outages-period"
            format={DATE_FORMAT}
            value={[addDays(new Date(), -days + 1), new Date()]}
            change={(args: any) => {
              if (!args.startDate || !args.endDate) return;
              const span = Math.round((args.endDate.getTime() - args.startDate.getTime()) / 86400000) + 1;
              const preset = span <= 1 ? '24h' : span <= 7 ? '7d' : '30d';
              if (preset !== filters.preset) setFilters({ ...filters, preset });
            }}
          >
            <PresetsDirective>
              <PresetDirective label="Last 24 hours" start={addDays(new Date(), 0)} end={addDays(new Date(), 0)} />
              <PresetDirective label="Last 7 days" start={addDays(new Date(), -6)} end={addDays(new Date(), 0)} />
              <PresetDirective label="Last 30 days" start={addDays(new Date(), -29)} end={addDays(new Date(), 0)} />
            </PresetsDirective>
          </DateRangePickerComponent>
        </FilterField>
        <FilterField label="Region" size="select" htmlFor="outages-region">
          <DropDownListComponent id="outages-region"
            dataSource={[{ text: 'All', value: 'all' }, ...fixture.regions.map(r => ({ text: r, value: r }))]}
            fields={{ text: 'text', value: 'value' }} value={filters.region}
            change={(args: any) => setFilters({ ...filters, region: args.value })} />
        </FilterField>
        <FilterField label="Cause" size="select" htmlFor="outages-cause">
          <DropDownListComponent id="outages-cause"
            dataSource={[{ text: 'All', value: 'all' }, 'Weather', 'Vegetation', 'Equipment', 'Vehicle', 'Animal', 'Underground', 'Other'].map(o => typeof o === 'string' ? { text: o, value: o } : o)}
            fields={{ text: 'text', value: 'value' }} value={filters.cause}
            change={(args: any) => setFilters({ ...filters, cause: args.value })} />
        </FilterField>
      </FilterBar>

      <TabComponent cssClass="outages-tabs" heightAdjustMode="Auto" selectedItem={activeTab} selected={(args: any) => setActiveTab(args.selectedIndex)}>
        <TabItemsDirective>
          <TabItemDirective header={{ text: 'Outage Events' }} content={() => (
            <div className="e-card panel-card outage-grid-card">
              <GridComponent
                id="outage-events-grid"
                dataSource={gridEvents}
                allowSorting allowFiltering allowGrouping
                rowHeight={40}
                height="440"
                width="100%"
                groupSettings={{ showDropArea: true }}
                filterSettings={{ type: 'Excel' }}
                toolbar={['Search']}
                created={(args: any) => {
                  // The created event can fire without the component payload (the React
                  // wrapper notifies the model observer once with no arguments).
                  document.getElementById('outage-events-grid_searchbar')?.setAttribute('aria-label', 'Search outage events');
                }}
              >
                <GridInject services={[Group, Filter, Search, Toolbar, Aggregate]} />
                <ColumnsDirective>
                  <ColumnDirective field="id" headerText="Event" isPrimaryKey width="110" />
                  <ColumnDirective field="priority" headerText="Priority" width="100" />
                  <ColumnDirective field="status" headerText="Status" width="110" template={(props: any) => <span className={`status-badge status-badge--${STATUS_TONES[props.status]}`}>{props.status.charAt(0).toUpperCase() + props.status.slice(1)}</span>} />
                  <ColumnDirective field="customersOut" headerText="Customers out" format="N0" textAlign="Right" width="140" />
                  <ColumnDirective field="reported" headerText="Reported" type="date" format="MM/dd/yyyy" width="160" />
                  <ColumnDirective headerText="Actions" width="260" template={(props: any) => (
                    <ButtonComponent cssClass="e-outline track-btn" type="button" onClick={() => navigate('/restoration')}>Track this event's restoration</ButtonComponent>
                  )} allowSorting={false} allowFiltering={false} />
                </ColumnsDirective>
                {/* The React hierarchy is AggregatesDirective > AggregateDirective >
                    AggregateColumnsDirective > AggregateColumnDirective; a flattened tree
                    crashes ej2-react-base child validation and unmounts the whole tab. */}
                <AggregatesDirective>
                  <AggregateDirective>
                    <AggregateColumnsDirective>
                      <AggregateColumnDirective field="customersOut" type="Sum" format="N0" footerTemplate="Sum: ${Sum}" />
                    </AggregateColumnsDirective>
                  </AggregateDirective>
                </AggregatesDirective>
              </GridComponent>
            </div>
          )} />
          <TabItemDirective header={{ text: 'Incident Board' }} content={() => (
            <div className="e-card panel-card outage-kanban-card">
              <p className="outage-kanban-hint">Cards move forward through the workflow; a closed incident reopens as a new record. In Progress is limited to 6 cards.</p>
              <KanbanComponent
                key={boardIncidents.length}
                dataSource={boardIncidents}
                keyField="column"
                cardSettings={{ headerField: 'id', template: incidentCard }}
                swimlaneSettings={{ keyField: 'region' }}
                dialogSettings={{ fields: [{ text: 'ID', key: 'id', type: 'Input' }, { text: 'Note', key: 'note', type: 'TextArea' }] }}
              >
                <KanbanInject services={[]} />
                <KanbanColumnsDirective>
                  <KanbanColumnDirective headerText="Triage" keyField="triage" transitionColumns={['assigned', 'in-progress']} />
                  <KanbanColumnDirective headerText="Assigned" keyField="assigned" transitionColumns={['triage', 'in-progress']} />
                  <KanbanColumnDirective headerText="In Progress" keyField="in-progress" transitionColumns={['assigned', 'restored']} allowToggle={true} {...({ minLimit: 1, maxLimit: 6 } as any)} />
                  <KanbanColumnDirective headerText="Restored" keyField="restored" transitionColumns={['restored']} />
                </KanbanColumnsDirective>
              </KanbanComponent>
            </div>
          )} />
        </TabItemsDirective>
      </TabComponent>

      <SituationAssistant scope={assistantScope} />
    </div>
  );
}
