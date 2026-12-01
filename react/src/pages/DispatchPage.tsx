// Crew Dispatch: a dispatch day is a Scheduler with crew resources. Edits stay in the
// session (public session mode); the editor template carries the record's own fields.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ScheduleComponent, Day, Week, TimelineViews, ViewsDirective, ViewDirective, ResourcesDirective, ResourceDirective, Inject } from '@syncfusion/ej2-react-schedule';
import { Internationalization } from '@syncfusion/ej2-base';
import { useSession } from '../state/session';
import { addDays } from '../domain/dates';
import { ContentSkeleton } from '../components/ContentSkeleton';
import { useTheme } from '../state/theme';
import { palette } from '../styles/palette';

const intl = new Internationalization();

function windowLabel(start: Date, end: Date): string {
  return `${intl.formatDate(start, { skeleton: 'hm' })} – ${intl.formatDate(end, { skeleton: 'hm' })}`;
}

// Resource header, event, and quick-info templates read only fields on the record.
function crewResourceHeader(props: any): JSX.Element {
  const data = props?.resourceData ?? {};
  return (
    <div className="crew-resource" title={`${data.text} — ${data.specialty} · ${data.region}`}>
      <div className="crew-resource__name">{data.text}</div>
      <div className="crew-resource__meta">{data.specialty} · {data.region}</div>
    </div>
  );
}

function shiftEvent(props: any): JSX.Element {
  return (
    <div className="shift-event">
      <div className="shift-event__title">{props.AssignmentLabel}</div>
      <div className="shift-event__meta">{props.Region} · {props.WindowLabel}</div>
    </div>
  );
}

function shiftQuickInfo(props: any): JSX.Element {
  if (props?.elementType === 'cell' || props?.CrewId === undefined) return <div />;
  return (
    <div className="shift-quick">
      <div className="shift-quick__title">{props.CrewName}</div>
      <div>{props.Specialty} · {props.Region}</div>
      <div>{props.WindowLabel}</div>
      <div>{props.Description}</div>
    </div>
  );
}

export default function DispatchPage() {
  const { fixture } = useSession();
  const shifts = fixture.shifts;
  const theme = useTheme();

  const scheduleEvents = useMemo(() => shifts.map(shift => {
    const crew = fixture.crews.find(c => c.id === shift.crewId)!;
    const start = addDays(new Date(), shift.dayOffset);
    start.setHours(shift.startHour, 0, 0, 0);
    const end = new Date(start);
    end.setHours(shift.endHour, 0, 0, 0);
    const assignmentLabel = shift.assignment === 'patrol' ? 'Patrol' : shift.assignment;
    return {
      Id: shift.id,
      Subject: assignmentLabel,
      CrewId: crew.id,
      CrewName: crew.name,
      Specialty: crew.specialty,
      Region: crew.region,
      AssignmentLabel: assignmentLabel,
      WindowLabel: windowLabel(start, end),
      StartTime: start,
      EndTime: end,
      Description: shift.note,
    };
  }), [shifts, fixture.crews]);

  // Scheduler resources are categories: chart series tones from the palette module, never status hues.
  const chartPalette = palette(theme.theme);
  const crewResources = useMemo(() => fixture.crews.map(crew => ({
    text: crew.name,
    id: crew.id,
    specialty: crew.specialty,
    region: crew.region,
    color: chartPalette.series[[0, 1, 2, 4][['Line', 'Vegetation', 'Substation', 'Assessment'].indexOf(crew.specialty)]],
  })), [fixture.crews, chartPalette]);

  // The Schedule mounts one frame after the theme is ready, so its spinner pane
  // appears inside the already-laid-out card instead of over the bare page.
  const [laid, setLaid] = useState(false);
  const scheduleRef = useRef<any>(null);
  // The opening date is created once and the Scheduler owns navigation from there, so
  // a re-render never pushes a date back over Today, the arrows or a view change.
  const initialDate = useRef(new Date()).current;
  useEffect(() => { if (theme.ready) { const id = requestAnimationFrame(() => setLaid(true)); return () => cancelAnimationFrame(id); } }, [theme.ready]);
  if (!laid) return <ContentSkeleton lines={8} />;

  return (
    <div className="app-page">
      <header className="app-page__header">
        <h1 className="app-page__title">Crew Dispatch</h1>
        <p className="app-page__intro">Each crew has its own row. A shift shows the assignment, the region, and the hours.</p>
      </header>
      <section className="e-card panel-card dispatch-card" aria-label="Crew shift schedule">
        <div className="e-card-content">
          <ScheduleComponent
            ref={scheduleRef}
            key={theme.theme}
            cssClass="crew-schedule"
            height="720px"
            selectedDate={initialDate}
            currentView="TimelineDay"
            startHour="06:00"
            endHour="22:00"
            workHours={{ highlight: true, start: '07:00', end: '19:00' }}
            timeScale={{ enable: true, interval: 120, slotCount: 1 }}
            rowAutoHeight
            group={{ resources: ['Crews'] }}
            resourceHeaderTemplate={crewResourceHeader}
            editorTemplate={dispatchEditorTemplate}
            quickInfoTemplates={{ content: shiftQuickInfo }}
            actionBegin={(args: any) => { if (args.requestType === 'eventCreate' || args.requestType === 'eventChange' || args.requestType === 'eventRemove') args.cancel = true; }}
            eventSettings={{ dataSource: scheduleEvents, template: shiftEvent }}
          >
            <Inject services={[Day, Week, TimelineViews]} />
            <ViewsDirective>
              <ViewDirective option="Day" />
              <ViewDirective option="Week" />
              <ViewDirective option="TimelineDay" />
              {/* A full week of hourly slots; each hour has a fixed width and the timeline scrolls
                  sideways, so every time label keeps its own room. */}
              <ViewDirective option="TimelineWeek" timeScale={{ enable: true, interval: 60, slotCount: 2 }} />
            </ViewsDirective>
            <ResourcesDirective>
              <ResourceDirective field="CrewId" title="Crew" name="Crews" allowMultiple={false} dataSource={crewResources} textField="text" idField="id" colorField="color" />
            </ResourcesDirective>
          </ScheduleComponent>
        </div>
      </section>
    </div>
  );
}

// The editor carries the shift's own fields; every input is labelled (e-field with
// data-name; the multi-line text uses a plain textarea because the TextBox control
// does not pass data-name through to it).
function dispatchEditorTemplate(props: any): JSX.Element {
  return props && props.CrewId !== undefined ? (
    <table className="schedule-editor-table">
      <tbody>
        <tr><td className="e-textlabel">Assignment</td><td colSpan={2}><input className="e-field e-input" type="text" name="Subject" data-name="Subject" defaultValue={props.Subject} /></td></tr>
        <tr><td className="e-textlabel">Crew</td><td colSpan={2}><input className="e-field e-input" type="text" name="CrewName" data-name="CrewName" defaultValue={props.CrewName} /></td></tr>
        <tr><td className="e-textlabel">Specialty</td><td colSpan={2}><input className="e-field e-input" type="text" name="Specialty" data-name="Specialty" defaultValue={props.Specialty} /></td></tr>
        <tr><td className="e-textlabel">Region</td><td colSpan={2}><input className="e-field e-input" type="text" name="Region" data-name="Region" defaultValue={props.Region} /></td></tr>
        <tr><td className="e-textlabel">Notes</td><td colSpan={2}><textarea className="e-field e-input" name="Description" data-name="Description" defaultValue={props.Description} rows={3} cols={50} aria-label="Notes" /></td></tr>
        <tr><td className="e-textlabel">From</td><td colSpan={2}><input className="e-field" type="datetime" name="StartTime" data-name="StartTime" /></td></tr>
        <tr><td className="e-textlabel">To</td><td colSpan={2}><input className="e-field" type="datetime" name="EndTime" data-name="EndTime" /></td></tr>
      </tbody>
    </table>
  ) : <div />;
}
