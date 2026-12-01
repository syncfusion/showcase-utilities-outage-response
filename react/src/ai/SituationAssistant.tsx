// The FAB-launched AI AssistView drawer. Only pages where AI reduces manual analysis
// render it (overview and outages). Answers are mock, grounded in the current session.
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { FabComponent, ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { AIAssistViewComponent, type PromptRequestEventArgs } from '@syncfusion/ej2-react-interactive-chat';
import { sampleProvider, type AIContext } from './sampleProvider';

// The sample answer is markdown-like text. The view renders HTML, so bold markers
// and line breaks become elements. The text is escaped first; it is our own sample.
function responseHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\n/g, '<br>');
}

export function SituationAssistant({ scope }: { scope: { scopeLabel: string; context: AIContext } }) {
  const { scopeLabel, context } = scope;
  const [open, setOpen] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);
  const assistRef = useRef<AIAssistViewComponent | null>(null);
  const contextRef = useRef({ scopeLabel, context });
  contextRef.current = { scopeLabel, context };

  // Cancel an in-flight answer when the drawer closes or a new prompt starts.
  useEffect(() => () => controllerRef.current?.abort(), []);

  async function onPromptRequest(args: PromptRequestEventArgs) {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    try {
      const response = await sampleProvider.respond(
        { prompt: args.prompt ?? '', scopeLabel: contextRef.current.scopeLabel, context: contextRef.current.context },
        controller.signal,
      );
      // promptRequest does not render args.result. The view shows a reply only
      // after addPromptResponse, including when the prompt came from a suggestion.
      if (!controller.signal.aborted) assistRef.current?.addPromptResponse(responseHtml(response));
    } catch (error) {
      if ((error as DOMException).name !== 'AbortError') throw error;
    }
  }

  // The sidebar translates the workspace, even by 0. A fixed button inside that
  // box sticks to the bottom of the page. The button and the drawer render on
  // document.body so they stay at the viewport corner while the page scrolls.
  return createPortal(
    <>
      <FabComponent
        id="situation-fab"
        iconCss="e-icons e-comment-show"
        position="BottomRight"
        cssClass="e-primary app-fab"
        type="button"
        aria-label="Ask AI for a situation summary"
        onClick={() => setOpen(value => !value)}
      />
      {open ? (
        <div className="ai-drawer" role="dialog" aria-label="Situation Assistant">
          <div className="ai-drawer__header">
            <div>
              <h2 className="ai-drawer__title">Situation Assistant</h2>
              <p className="ai-drawer__note">Sample AI — answers run on this tab's session data, no external model.</p>
            </div>
            <ButtonComponent cssClass="e-flat ai-drawer__close" type="button" aria-label="Close Situation Assistant" onClick={() => setOpen(false)}>
              <X size={18} aria-hidden="true" />
            </ButtonComponent>
          </div>
          <AIAssistViewComponent
            id="situation-assist"
            ref={assistRef}
            promptSuggestions={[
              'Summarize the current outage situation',
              'Which events are past their ETR target?',
              'Which region has the most customers out?',
              'Explain the restoration trend',
            ]}
            promptRequest={onPromptRequest}
          />
        </div>
      ) : null}
    </>,
    document.body,
  );
}
