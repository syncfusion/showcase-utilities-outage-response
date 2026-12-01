// One culture for every Syncfusion control. Call applyAppCulture() once at startup, before the first
// control renders. Charts, grids, pivots, and pickers then format with their own format properties
// (C0, N0, P1, MM/dd/yyyy) in this culture. Compact money ($6.89M) is the one form those format
// strings do not express; that helper lives in format.ts.
import { loadCldr, setCulture } from '@syncfusion/ej2-base';
import * as numberingSystems from '@syncfusion/ej2-cldr-data/supplemental/numberingSystems.json';
import * as currencyData from '@syncfusion/ej2-cldr-data/supplemental/currencyData.json';
import * as gregorian from '@syncfusion/ej2-cldr-data/main/en/ca-gregorian.json';
import * as numbers from '@syncfusion/ej2-cldr-data/main/en/numbers.json';
import * as timeZoneNames from '@syncfusion/ej2-cldr-data/main/en/timeZoneNames.json';

/** BCP 47 culture passed to setCulture. CLDR data below is the matching `en` main bundle. */
export const APP_CULTURE = 'en-US';

export function applyAppCulture(culture: string = APP_CULTURE): void {
  loadCldr(numberingSystems, currencyData, gregorian, numbers, timeZoneNames);
  setCulture(culture);
}
