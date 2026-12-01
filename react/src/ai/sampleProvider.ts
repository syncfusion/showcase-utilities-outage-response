// Sample AI provider behind a port. Answers are template-generated from the current
// session snapshot and labeled as sample output; no external model, no credentials.
import type { Fixture } from '../data/fixture';
import type { Incident } from '../domain/types';
import { count, percent } from '../domain/format';

export interface AIContext {
  activeEvents: number;
  customersOut: number;
  pastEtr: number;
  worstRegion: string | null;
  openIncidents: number;
}

export type AIRequest = { prompt: string; scopeLabel: string; context: AIContext };

/** The port a customer replaces with a real provider (credentials stay server-side). */
export interface OutageAIProvider {
  respond(request: AIRequest, signal: AbortSignal): Promise<string>;
}

export function buildAIContext(fixture: Fixture, incidents: Incident[], filteredActive: number, customersOut: number, pastEtr: number): AIContext {
  const byRegion = new Map<string, number>();
  for (const event of fixture.events) {
    if (event.status !== 'active') continue;
    byRegion.set(event.region, (byRegion.get(event.region) ?? 0) + event.customersOut);
  }
  const worstRegion = [...byRegion.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  return {
    activeEvents: filteredActive,
    customersOut,
    pastEtr,
    worstRegion,
    openIncidents: incidents.filter(incident => incident.column !== 'restored').length,
  };
}

const sleep = (ms: number, signal: AbortSignal) => new Promise<void>((resolve, reject) => {
  const timer = setTimeout(resolve, ms);
  signal.addEventListener('abort', () => { clearTimeout(timer); reject(new DOMException('Aborted', 'AbortError')); }, { once: true });
});

/** Mock responses grounded in the live session numbers, named for their scope. */
export const sampleProvider: OutageAIProvider = {
  async respond({ prompt, context, scopeLabel }: AIRequest, signal: AbortSignal) {
    await sleep(600 + Math.min(prompt.length * 8, 900), signal);
    const scope = `for ${scopeLabel}`;
    
    if (/summar|situation|status/i.test(prompt)) {
      return [
        `**Situation summary** ${scope}:`,
        `- ${count(context.customersOut)} customers are out across ${count(context.activeEvents)} active outage events.`,
        `- ${count(context.pastEtr)} active events are past their restoration target of 6 hours.`,
        `- ${context.worstRegion ? `${context.worstRegion} carries the most customers out.` : 'No single region dominates.'}`,
        `- ${count(context.openIncidents)} incidents are open on the board (not yet restored).`,
        '',
        'Sample AI — generated from this tab session data; no external model is called.',
      ].join('\n');
    }
    if (/etr|target|overdue|late/i.test(prompt)) {
      return `**Restoration estimates** ${scope}: ${count(context.pastEtr)} of ${count(context.activeEvents)} active events are past the 6-hour target. Prioritize the oldest P1 events first — the incident board shows which have no crew assigned yet. *(Sample AI, session data only.)*`;
    }
    if (/region|area|worst/i.test(prompt)) {
      return `**Regional impact** ${scope}: ${context.worstRegion ? `${context.worstRegion} has the most customers out.` : 'Impact is spread evenly across regions.'} Use the region filter or the map to focus the register on one area. *(Sample AI, session data only.)*`;
    }
    if (/trend|restore|recover/i.test(prompt)) {
      return `**Restoration trend** ${scope}: customers-out levels are compared against restored counts in the trend chart; the dashed line marks the restoration target rate. The last point equals the headline Customers Out figure. *(Sample AI, session data only.)*`;
    }
    return `I can summarize the outage situation, list events past their restoration target, compare regional impact, or explain the restoration trend — all **${scope}**. Ask one of those, or use a suggestion chip. *(Sample AI, session data only.)*`;
  },
};
