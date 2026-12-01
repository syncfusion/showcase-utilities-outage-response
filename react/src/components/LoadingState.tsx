import { useEffect, useRef } from 'react';
import { createSpinner, hideSpinner, showSpinner } from '@syncfusion/ej2-react-popups';

// The one loading indicator after startup. The Syncfusion spinner and the label sit in the same
// role="status" region, so a check that reads that region's text finds "Loading" and does not count
// the spinner pane as a second indicator. `screen` fills the window, `overlay` covers its positioned
// parent (a control loading a document), and the default sits in the page's content area. The HTML
// startup frame keeps its own ring, because this component cannot run before the scripts load.
export function LoadingState({ label, variant = 'page' }: { label: string; variant?: 'screen' | 'overlay' | 'page' }) {
  const target = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = target.current;
    if (!element) return;
    createSpinner({ target: element, type: 'Tailwind3', width: '32px' });
    showSpinner(element);
    return () => hideSpinner(element);
  }, []);
  return (
    <div
      className={`app-loading${variant === 'page' ? '' : ` app-loading--${variant}`}`}
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div ref={target} className="app-loading__spinner" aria-hidden="true" />
      <span className="app-loading__label">{label}</span>
    </div>
  );
}
