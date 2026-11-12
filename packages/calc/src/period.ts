/** Helpers for monthly pay periods. Dates are handled as UTC calendar days. */

export function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function parseIsoDate(value: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) throw new RangeError(`Invalid date: ${value}`);
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  if (toIsoDate(d) !== value) throw new RangeError(`Invalid date: ${value}`);
  return d;
}

export function monthPeriod(year: number, month: number): { start: string; end: string } {
  const start = new Date(Date.UTC(year, month - 1, 1));
  const end = new Date(Date.UTC(year, month, 0));
  return { start: toIsoDate(start), end: toIsoDate(end) };
}

/** Returns the Monday of the ISO week that contains the given date. */
export function weekStart(date: Date): Date {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay() === 0 ? 7 : d.getUTCDay();
  d.setUTCDate(d.getUTCDate() - (day - 1));
  return d;
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date.getTime());
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

/** A week belongs to the period in which its Monday falls. */
export function weekInPeriod(weekStartIso: string, periodStart: string, periodEnd: string): boolean {
  return weekStartIso >= periodStart && weekStartIso <= periodEnd;
}

export function formatPeriod(start: string, end: string): string {
  const fmt = (d: Date) =>
    d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
  return `${fmt(parseIsoDate(start))} - ${fmt(parseIsoDate(end))}`;
}
