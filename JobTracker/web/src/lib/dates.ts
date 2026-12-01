const pad = (n: number) => String(n).padStart(2, "0");

/** Local calendar date as YYYY-MM-DD. */
export function toDateKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Local calendar date `days` away from `base`, as YYYY-MM-DD. */
export function dateOffset(base: Date, days: number): string {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + days);
  return toDateKey(d);
}

/** UTC ISO timestamp for a local date `days` away from `base`, at hh:mm local time. */
export function timestampOffset(base: Date, days: number, hh = 9, mm = 0): string {
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + days, hh, mm);
  return d.toISOString();
}

const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** "Wed 2 Dec", as in the prototype. */
export function formatDay(d: Date): string {
  return `${WD[d.getDay()]} ${d.getDate()} ${MON[d.getMonth()]}`;
}

/** "2 Dec", as in the prototype. */
export function formatShort(d: Date): string {
  return `${d.getDate()} ${MON[d.getMonth()]}`;
}

/** Monday 00:00 local of the week containing `d`. */
export function startOfWeek(d: Date): Date {
  const day = (d.getDay() + 6) % 7;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - day);
}

export function nowIso(): string {
  return new Date().toISOString();
}
