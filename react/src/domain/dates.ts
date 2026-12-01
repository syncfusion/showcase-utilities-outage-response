// Whole-day offsets from the moment this function runs, which is when the page opens.
// Today is onOpen() or addDays(new Date(), 0). A past event is a negative count:
// addDays(new Date(), -1) is yesterday, addDays(new Date(), -7) is a week ago.
// A future event is a positive count: addDays(new Date(), 1) is tomorrow.
// new Date() - 1 is one millisecond, not one day. Copy to src/domain/dates.ts.

/** Local midnight of `date` (default: now). */
export function startOfDay(date: Date = new Date()): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/** `days` whole days after `date`. A negative count is in the past. DST-safe: it moves the calendar day, not 86,400,000 ms. */
export function addDays(date: Date, days: number): Date {
  const next = startOfDay(date);
  next.setDate(next.getDate() + days);
  return next;
}

/** The calendar day the page opened, plus a whole-day offset. */
export function onOpen(days = 0): Date {
  return addDays(new Date(), days);
}
