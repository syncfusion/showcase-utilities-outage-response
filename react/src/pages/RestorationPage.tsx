// Restoration Plan: a restoration plan is dependent tasks, hour-grain. Finish-to-start
// dependencies with connector tooltips, a now marker, and a zoom toolbar.
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  GanttComponent, ColumnsDirective, ColumnDirective,
  Inject as GanttInject, Toolbar, Edit, DayMarkers, EventMarkerDirective, EventMarkersDirective, Sort,
} from '@syncfusion/ej2-react-gantt';
import { Internationalization } from '@syncfusion/ej2-base';
import { useSession } from '../state/session';
import { addDays } from '../domain/dates';
import { useTheme } from '../state/theme';
import { ContentSkeleton } from '../components/ContentSkeleton';

const intl = new Internationalization();

function windowLabel(start: Date, end: Date): string {
  const startDay = intl.formatDate(start, { skeleton: 'MMMd' });
  const endDay = intl.formatDate(end, { skeleton: 'MMMd' });
  const from = intl.formatDate(start, { skeleton: 'hm' });
  const to = intl.formatDate(end, { skeleton: 'hm' });
  return startDay === endDay ? `${startDay}, ${from} – ${to}` : `${startDay}, ${from} – ${endDay}, ${to}`;
}

function stepStatus(progress: number): string {
  if (progress >= 100) return 'Done';
  if (progress > 0) return 'In progress';
  return 'Not started';
}

// Label and tooltip templates read only fields on the record. A string label such as
// '${status}' stays blank unless that field is also a grid column.
function taskRecord(props: any) {
  return props?.taskData ?? props ?? {};
}

function restorationBarLabel(props: any): JSX.Element {
  const data = taskRecord(props);
  return <span className="gantt-bar-label">{data.barLabel ?? ''}</span>;
}

// Hour cells stay wide enough to read a step. Zoom stays on the hour scale so a
// multi-day plan does not collapse an 8-hour job into a sliver.
const hourZoomLevels = [
  {
    topTier: { unit: 'Day' as const, format: 'EEE, MMM d' },
    bottomTier: { unit: 'Hour' as const, count: 6, format: 'h a' },
    timelineUnitSize: 140,
    timelineViewMode: 'Hour' as const,
    level: 0,
    updateTimescaleView: true,
  },
  {
    topTier: { unit: 'Day' as const, format: 'EEE, MMM d' },
    bottomTier: { unit: 'Hour' as const, count: 4, format: 'MMM d, h a' },
    timelineUnitSize: 132,
    timelineViewMode: 'Hour' as const,
    level: 1,
    updateTimescaleView: true,
  },
  {
    topTier: { unit: 'Day' as const, format: 'EEE, MMM d' },
    bottomTier: { unit: 'Hour' as const, count: 2, format: 'h a' },
    timelineUnitSize: 88,
    timelineViewMode: 'Hour' as const,
    level: 2,
    updateTimescaleView: true,
  },
];

function restorationTaskTooltip(props: any): JSX.Element {
  const data = taskRecord(props);
  const progress = Math.round(Number(data.Progress) || 0);
  return (
    <div className="gantt-tip">
      <div className="gantt-tip__title">{data.TaskName}</div>
      <div>{data.status} · {progress}%</div>
      <div>Event {data.eventDetail ?? data.eventId}</div>
      <div>{data.crewDetail ?? data.crew}</div>
      <div>{data.window}</div>
    </div>
  );
}

function restorationLinkTooltip(): JSX.Element {
  return <div className="gantt-tip">Finish-to-start: this step starts when the previous step finishes.</div>;
}

function paintTaskbar(args: any): void {
  const data = args?.data?.taskData ?? args?.data ?? {};
  const tone = data.status === 'Done' ? 'success' : data.status === 'In progress' ? 'info' : 'neutral';
  const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  args.taskbarBgColor = css(`--color-sf-bg-${tone}-primary`);
  args.taskbarBorderColor = css(`--color-sf-fg-${tone}-primary`);
  args.progressBarBgColor = css(`--color-sf-fg-${tone}-primary`);
}

export default function RestorationPage() {
  const { fixture } = useSession();
  const theme = useTheme();
  const ganttRef = useRef<GanttComponent>(null);
  const fitted = useRef(false);

  const ganttData = useMemo(() => {
    const crewName = (id: string) => fixture.crews.find(crew => crew.id === id)?.name ?? id;
    const jobs = new Map<string, any[]>();
    for (const task of fixture.restoration) {
      if (!jobs.has(task.jobId)) jobs.set(task.jobId, []);
      jobs.get(task.jobId)!.push(task);
    }
    return [...jobs.entries()].map(([jobId, tasks], index) => {
      const children = tasks.map(task => {
        const start = addDays(new Date(), task.startDayOffset);
        start.setHours(task.startHour, 0, 0, 0);
        const end = new Date(start.getTime() + task.durationHours * 3600000);
        const progress = Math.round(task.progress * 100);
        const status = stepStatus(progress);
        return {
          TaskID: task.id,
          TaskName: task.name,
          crew: crewName(task.crewId),
          eventId: task.eventId,
          StartDate: start,
          EndDate: end,
          Duration: task.durationHours,
          Progress: progress,
          Predecessor: task.predecessor ? `${task.predecessor}FS` : null,
          status,
          window: windowLabel(start, end),
          barLabel: `${status} · ${progress}%`,
        };
      });
      const first = children[0];
      const last = children[children.length - 1];
      const spanHours = Math.max(1, Math.round((last.EndDate.getTime() - first.StartDate.getTime()) / 3600000));
      const average = Math.round(children.reduce((sum, child) => sum + child.Progress, 0) / children.length);
      const status = stepStatus(average);
      const crews = [...new Set(children.map(child => child.crew))];
      const events = [...new Set(children.map(child => child.eventId))];
      const lead = (value: string) => value.split('·')[0].trim();
      return {
        // Parent ids must not be the hyphen prefix of a child predecessor. The Gantt
        // parser treats "-" as an offset, so "job-01-1FS" would bind parent "job-01"
        // and then drop the link. "plan-job-01" leaves the sibling FS line in place.
        TaskID: `plan-${jobId}`,
        TaskName: `Restoration job ${index + 1}`,
        crew: crews.length === 1 ? crews[0] : `${lead(crews[0])} + ${crews.length - 1}`,
        crewDetail: crews.join(', '),
        eventId: events.length === 1 ? events[0] : `${events[0]} + ${events.length - 1}`,
        eventDetail: events.join(', '),
        StartDate: first.StartDate,
        EndDate: last.EndDate,
        Duration: spanHours,
        Progress: average,
        status,
        window: windowLabel(first.StartDate, last.EndDate),
        barLabel: `${children.length} steps · ${average}%`,
        children,
      };
    });
  }, [fixture.restoration, fixture.crews]);

  const now = useMemo(() => new Date(), []);
  const projectStart = useMemo(() => {
    const date = addDays(new Date(), -1);
    date.setHours(5, 0, 0, 0);
    return date;
  }, []);
  const projectEnd = useMemo(() => {
    const date = addDays(new Date(), 2);
    date.setHours(0, 0, 0, 0);
    return date;
  }, []);

  // The Gantt mounts one frame after the theme is ready (see DispatchPage for why).
  const [laid, setLaid] = useState(false);
  useEffect(() => { if (theme.ready) { const id = requestAnimationFrame(() => setLaid(true)); return () => cancelAnimationFrame(id); } }, [theme.ready]);
  useEffect(() => { fitted.current = false; }, [theme.theme]);
  if (!laid) return <ContentSkeleton lines={8} />;

  return (
    <div className="app-page">
      <header className="app-page__header">
        <h1 className="app-page__title">Restoration Plan</h1>
        <p className="app-page__intro">Dependent restoration tasks at hour grain. The now marker shows where the working day stands.</p>
      </header>
      <section className="e-card panel-card" aria-label="Restoration Gantt">
        <div className="e-card-content">
          <GanttComponent
            ref={ganttRef}
            key={theme.theme}
            dataSource={ganttData}
            taskFields={{ id: 'TaskID', name: 'TaskName', startDate: 'StartDate', endDate: 'EndDate', duration: 'Duration', progress: 'Progress', child: 'children', dependency: 'Predecessor' }}
            durationUnit="Hour"
            taskMode="Manual"
            timelineSettings={hourZoomLevels[1]}
            zoomingLevels={hourZoomLevels}
            enablePredecessorValidation={false}
            connectorLineWidth={2}
            includeWeekend
            workWeek={['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']}
            dayWorkingTime={[{ from: 0, to: 23 }]}
            toolbar={['ZoomIn', 'ZoomOut', 'ZoomToFit', 'ExpandAll', 'CollapseAll']}
            height="560"
            rowHeight={46}
            taskbarHeight={20}
            splitterSettings={{ columnIndex: 4 }}
            projectStartDate={projectStart}
            projectEndDate={projectEnd}
            labelSettings={{ rightLabel: restorationBarLabel }}
            tooltipSettings={{ showTooltip: true, taskbar: restorationTaskTooltip, connectorLine: restorationLinkTooltip }}
            queryTaskbarInfo={paintTaskbar}
            dataBound={() => {
              // The timeline finishes its first layout after dataBound. Scrolling on the
              // next turn lands on today; fitting the whole plan would drop back to days.
              if (!fitted.current) {
                fitted.current = true;
                window.setTimeout(() => {
                  const gantt = ganttRef.current as any;
                  const morning = addDays(new Date(), 0);
                  morning.setHours(5, 0, 0, 0);
                  const left = gantt?.dataOperation?.getTaskLeft?.(morning, false, gantt.defaultCalendarContext);
                  const scroller = gantt?.ganttChartModule?.scrollElement;
                  if (scroller && typeof left === 'number') scroller.scrollLeft = Math.max(0, left);
                  else gantt?.scrollToDate?.(morning);
                }, 80);
              }
            }}
          >
            <GanttInject services={[Toolbar, Edit, DayMarkers, Sort]} />
            <EventMarkersDirective>
              <EventMarkerDirective day={now} label="Now" cssClass="restoration-now-marker" />
            </EventMarkersDirective>
            <ColumnsDirective>
              <ColumnDirective field="TaskName" headerText="Task" width="188" clipMode="EllipsisWithTooltip" />
              <ColumnDirective field="eventId" headerText="Event" width="168" clipMode="EllipsisWithTooltip" />
              <ColumnDirective field="crew" headerText="Crew" width="176" clipMode="EllipsisWithTooltip" />
              <ColumnDirective field="status" headerText="Status" width="112" clipMode="EllipsisWithTooltip" />
            </ColumnsDirective>
          </GanttComponent>
        </div>
      </section>
    </div>
  );
}
