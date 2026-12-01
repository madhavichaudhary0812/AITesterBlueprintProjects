/** Time-zone maths with the built-in Intl API (no extra library). All instants are UTC; zones are IANA names. */

const fmtCache = new Map<string, Intl.DateTimeFormat>();
function fmt(tz: string): Intl.DateTimeFormat {
  let f = fmtCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
    fmtCache.set(tz, f);
  }
  return f;
}

export interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}

export function zonedParts(instant: Date, tz: string): ZonedParts {
  const p = fmt(tz).formatToParts(instant);
  const get = (t: Intl.DateTimeFormatPartTypes) => Number(p.find((x) => x.type === t)?.value);
  return { year: get("year"), month: get("month"), day: get("day"), hour: get("hour"), minute: get("minute") };
}

/** Offset of `tz` from UTC at `utcMs`, in milliseconds. */
function offsetMs(utcMs: number, tz: string): number {
  const z = zonedParts(new Date(utcMs), tz);
  return Date.UTC(z.year, z.month - 1, z.day, z.hour, z.minute) - Math.floor(utcMs / 60000) * 60000;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Local calendar date (YYYY-MM-DD) of an instant in `tz`. */
export function zonedDateKey(instant: Date, tz: string): string {
  const z = zonedParts(instant, tz);
  return `${z.year}-${pad(z.month)}-${pad(z.day)}`;
}

export function zonedHhmm(instant: Date, tz: string): string {
  const z = zonedParts(instant, tz);
  return `${pad(z.hour)}:${pad(z.minute)}`;
}

/** UTC instant for wall-clock `hhmm` on `dateKey` in `tz` (handles daylight-saving changes). */
export function zonedToUtc(dateKey: string, hhmm: string, tz: string): Date {
  const [y, m, d] = dateKey.split("-").map(Number);
  const [h, mi] = hhmm.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, h, mi);
  const first = offsetMs(guess, tz);
  let t = guess - first;
  const second = offsetMs(t, tz);
  if (second !== first) t = guess - second;
  return new Date(t);
}

/** Adds whole days to a YYYY-MM-DD key. */
export function addDaysKey(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + days));
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

const minutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

/** True when local `hhmm` falls inside quiet hours [start, end), which may wrap past midnight. */
export function inQuietHours(hhmm: string, start: string, end: string): boolean {
  const t = minutes(hhmm);
  const s = minutes(start);
  const e = minutes(end);
  if (s === e) return false;
  return s < e ? t >= s && t < e : t >= s || t < e;
}

/** A reminder due inside quiet hours is moved to the end of them (PRD reminder engine). */
export function shiftOutOfQuietHours(instant: Date, tz: string, start: string, end: string): Date {
  const hhmm = zonedHhmm(instant, tz);
  if (!inQuietHours(hhmm, start, end)) return instant;
  const day = zonedDateKey(instant, tz);
  const wraps = minutes(start) > minutes(end);
  const endDay = wraps && minutes(hhmm) >= minutes(start) ? addDaysKey(day, 1) : day;
  return zonedToUtc(endDay, end, tz);
}
