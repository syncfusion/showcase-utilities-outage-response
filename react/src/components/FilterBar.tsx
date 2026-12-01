// A page's shared filters. Copy to src/components/FilterBar.tsx with filter-bar.css.
// Fields stay sized for their content, Reset is an outlined button, and a filter set from
// another control shows as a removable pill rather than a bare word.
//
//   <FilterBar title="Reporting scope" note="Applies to every report on this page"
//     canReset={changed} onReset={reset}
//     chips={country ? [{ label: 'Country', value: country, onRemove: () => setCountry(null) }] : []}>
//     <FilterField label="Reporting period" size="period" htmlFor="period">
//       <DateRangePickerComponent id="period" format={DATE_FORMAT} ... />
//     </FilterField>
//     <FilterField label="Region" size="select" htmlFor="region"><DropDownListComponent id="region" ... /></FilterField>
//   </FilterBar>
//
// - Each field is a visible label with a Syncfusion input, sized for its content (period 230px, select
//   200px, wide 320px), never stretched across the row; the gap between fields is --app-filter-gap.
// - Reset is an outlined Syncfusion Button with an icon, disabled while nothing differs from the defaults.
// - A filter set from another control (a map shape, a chart point, a list row) shows as a removable pill,
//   "Country: Canada ×", named "Remove Country filter: Canada" for assistive technology.
import type { ReactNode } from 'react';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { RotateCcw, X } from 'lucide-react';
import './filter-bar.css';

export type FilterChip = { label: string; value: string; onRemove: () => void };

export function FilterField({ label, size = 'select', htmlFor, children }: {
  label: string; size?: 'period' | 'select' | 'wide'; htmlFor?: string; children: ReactNode;
}) {
  return (
    <div className={`filter-field filter-field--${size}`}>
      <label className="filter-field__label" htmlFor={htmlFor}>{label}</label>
      {children}
    </div>
  );
}

export function FilterBar({ title, note, chips = [], canReset, onReset, children }: {
  title: string; note?: string; chips?: FilterChip[]; canReset?: boolean; onReset?: () => void; children: ReactNode;
}) {
  return (
    <section className="e-card filter-bar" aria-label={title}>
      <div className="filter-bar__intro">
        <span className="filter-bar__title">{title}</span>
        {note && <small className="filter-bar__note">{note}</small>}
      </div>
      {children}
      {chips.map(chip => (
        <ButtonComponent key={chip.label} cssClass="filter-chip" aria-label={`Remove ${chip.label} filter: ${chip.value}`} onClick={chip.onRemove}>
          {chip.label}: {chip.value}
          <X size={14} aria-hidden="true" />
        </ButtonComponent>
      ))}
      {onReset && (
        <ButtonComponent cssClass="e-outline filter-reset" disabled={!canReset} onClick={onReset}>
          <RotateCcw size={14} aria-hidden="true" />
          Reset
        </ButtonComponent>
      )}
    </section>
  );
}
