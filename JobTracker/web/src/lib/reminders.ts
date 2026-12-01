import type { JobTrackerDb } from "./db";
import { nowIso } from "./dates";
import { addDaysKey, shiftOutOfQuietHours, zonedDateKey, zonedToUtc } from "./tz";
import type { Application, Contact, Interview, Prefs, Reminder, ReminderRuleKey, ReminderType, Task } from "./types";

/**
 * In-browser reminder engine (milestone 3, guests). Rules from RICE-POT C module 4:
 * follow-up +7/+14 days after applying; deadline 3 and 1 day before; interview 24 h and 1 h before;
 * thank-you note the day after an interview; stale after 14 days; suggest Ghosted at 21 days;
 * reconnect after 30 days; offer deadline 3 days before. Date-based reminders fire at the user's
 * reminder time in their timezone; anything due inside quiet hours moves to the end of them.
 */

const RULE_OF: Partial<Record<ReminderType, ReminderRuleKey>> = {
  followUp7: "followUp",
  followUp14: "followUp",
  deadline3: "deadline",
  deadline1: "deadline",
  interview24h: "interview",
  interview1h: "interview",
  thankYou: "thankYou",
  stale: "stale",
  ghosted: "ghosted",
  reconnect: "reconnect",
  offerDeadline: "offerDeadline",
};

/** Reminder types the engine creates and cancels; task, custom and backup are handled separately. */
const GENERATED = new Set<ReminderType>(Object.keys(RULE_OF) as ReminderType[]);

export interface EngineInput {
  apps: Application[];
  interviews: Interview[];
  contacts: Contact[];
  tasks: Task[];
  prefs: Prefs;
  now: Date;
  /** When the guest first saved a real (non-sample) job; anchors the 30-day backup reminder. */
  firstUseAt?: string;
}

const CLOSED = new Set(["Accepted", "Rejected", "Withdrawn", "Ghosted"]);

type Desired = Pick<Reminder, "id" | "type" | "targetType" | "targetId" | "applicationId" | "dueAt">;

export function dateDue(dayKey: string, prefs: Prefs): Date {
  return shiftOutOfQuietHours(zonedToUtc(dayKey, prefs.reminderTime, prefs.timezone), prefs.timezone, prefs.quietStart, prefs.quietEnd);
}

function exactDue(instant: Date, prefs: Prefs): Date {
  return shiftOutOfQuietHours(instant, prefs.timezone, prefs.quietStart, prefs.quietEnd);
}

/** Every reminder the current data and rules call for. IDs include the anchor date, so a changed date is a new reminder. */
export function desiredReminders({ apps, interviews, contacts, prefs, now }: EngineInput): Desired[] {
  const out: Desired[] = [];
  const tz = prefs.timezone;
  const day = (iso: string) => zonedDateKey(new Date(iso), tz);
  const today = zonedDateKey(now, tz);
  const on = (t: ReminderType) => prefs.rules[RULE_OF[t]!];
  const add = (type: ReminderType, targetType: Desired["targetType"], targetId: string, anchor: string, due: Date, applicationId?: string) => {
    if (on(type)) out.push({ id: `${type}:${targetId}:${anchor}`, type, targetType, targetId, applicationId, dueAt: due.toISOString() });
  };
  const byId = new Map(apps.map((a) => [a.id, a]));

  for (const a of apps) {
    if (a.deleted || a.archivedAt) continue;
    if (a.appliedAt && (a.stage === "Applied" || a.stage === "Follow-up")) {
      const applied = day(a.appliedAt);
      add("followUp7", "application", a.id, applied, dateDue(addDaysKey(applied, 7), prefs), a.id);
      add("followUp14", "application", a.id, applied, dateDue(addDaysKey(applied, 14), prefs), a.id);
    }
    if (a.appliedAt && a.stage === "Applied") {
      const applied = day(a.appliedAt);
      add("ghosted", "application", a.id, applied, dateDue(addDaysKey(applied, 21), prefs), a.id);
    }
    if (a.stage === "Wishlist" && a.deadline && a.deadline >= today) {
      add("deadline3", "application", a.id, a.deadline, dateDue(addDaysKey(a.deadline, -3), prefs), a.id);
      add("deadline1", "application", a.id, a.deadline, dateDue(addDaysKey(a.deadline, -1), prefs), a.id);
    }
    if (["Screening", "Interviewing", "Follow-up"].includes(a.stage)) {
      const last = day(a.lastActivityAt);
      add("stale", "application", a.id, last, dateDue(addDaysKey(last, 14), prefs), a.id);
    }
    if (a.stage === "Offer" && a.offerReplyBy) {
      add("offerDeadline", "application", a.id, a.offerReplyBy, dateDue(addDaysKey(a.offerReplyBy, -3), prefs), a.id);
    }
  }

  for (const v of interviews) {
    const app = byId.get(v.applicationId);
    if (!app || app.deleted || CLOSED.has(app.stage)) continue;
    const start = new Date(v.startsAt);
    if (start > now) {
      add("interview24h", "interview", v.id, v.startsAt, exactDue(new Date(start.getTime() - 24 * 36e5), prefs), app.id);
      add("interview1h", "interview", v.id, v.startsAt, exactDue(new Date(start.getTime() - 36e5), prefs), app.id);
    }
    // Thank-you note the day after an interview; only for interviews from the last 2 days (prototype window).
    const ivDay = day(v.startsAt);
    if (start <= now && ivDay >= addDaysKey(today, -2)) add("thankYou", "interview", v.id, ivDay, dateDue(addDaysKey(ivDay, 1), prefs), app.id);
  }

  for (const c of contacts) {
    if (c.deleted) continue;
    const last = day(c.lastContactedAt);
    add("reconnect", "contact", c.id, last, dateDue(addDaysKey(last, 30), prefs));
  }

  return out;
}

const base = () => ({ updatedAt: nowIso(), deleted: false, isSample: false });

/**
 * Brings stored reminders in line with what the data calls for:
 * new → pending; no longer called for → cancelled (R2); pending with a moved time → new time (R6).
 * Done, snoozed and cancelled reminders keep their state.
 */
export async function reconcile(d: JobTrackerDb, input: EngineInput): Promise<void> {
  await d.transaction("rw", [d.reminders], async () => {
    const puts = planReconcile(await d.reminders.toArray(), input);
    if (puts.length) await d.reminders.bulkPut(puts);
  });
}

/** Pure part of reconcile, shared by the browser (IndexedDB) and the server (Postgres). Returns the records to write. */
export function planReconcile(stored: Reminder[], input: EngineInput): Reminder[] {
  const want = desiredReminders(input);
  const wantIds = new Set(want.map((w) => w.id));
  const byId = new Map(stored.map((r) => [r.id, r]));
  const puts: Reminder[] = [];
  for (const w of want) {
    const r = byId.get(w.id);
    if (!r) puts.push({ ...base(), ...w, status: "pending" });
    else if (r.status === "pending" && r.dueAt !== w.dueAt) puts.push({ ...r, dueAt: w.dueAt, updatedAt: nowIso() });
    else if (r.status === "cancelled") puts.push({ ...r, status: "pending", dueAt: w.dueAt, updatedAt: nowIso() });
  }
  for (const r of stored) {
    if (GENERATED.has(r.type) && !wantIds.has(r.id) && (r.status === "pending" || r.status === "snoozed")) puts.push({ ...r, status: "cancelled", updatedAt: nowIso() });
  }
  syncTaskReminders(input, stored, puts);
  syncBackupReminder(input, stored, puts);
  return puts;
}

/** Tasks with a due date get one reminder at the reminder time on that day; done tasks cancel it. */
function syncTaskReminders({ tasks, prefs }: EngineInput, stored: Reminder[], puts: Reminder[]): void {
  for (const t of tasks) {
    const id = `task:${t.id}`;
    const r = stored.find((x) => x.id === id);
    if (t.doneAt || t.deleted || !t.dueAt) {
      if (r && (r.status === "pending" || r.status === "snoozed")) puts.push({ ...r, status: "cancelled", updatedAt: nowIso() });
      continue;
    }
    const due = dateDue(t.dueAt.slice(0, 10), prefs).toISOString();
    if (!r) puts.push({ ...base(), id, type: "task", targetType: "task", targetId: t.id, applicationId: t.applicationId, dueAt: due, status: "pending" });
    else if (r.status === "pending" && r.dueAt !== due) puts.push({ ...r, dueAt: due, updatedAt: nowIso() });
  }
}

/** Guests who haven't backed up for 30 days get a reminder (PRD module 1). */
function syncBackupReminder({ prefs, firstUseAt }: EngineInput, stored: Reminder[], puts: Reminder[]): void {
  const anchor = prefs.lastBackupAt ?? firstUseAt;
  if (!anchor) return;
  const anchorDay = zonedDateKey(new Date(anchor), prefs.timezone);
  const id = `backup:account:${anchorDay}`;
  for (const r of stored) {
    if (r.type === "backup" && r.id !== id && (r.status === "pending" || r.status === "snoozed")) puts.push({ ...r, status: "cancelled", updatedAt: nowIso() });
  }
  if (!stored.some((r) => r.id === id)) {
    puts.push({ ...base(), id, type: "backup", targetType: "account", targetId: "account", dueAt: dateDue(addDaysKey(anchorDay, 30), prefs).toISOString(), status: "pending" });
  }
}

/** When a reminder is next due: its snooze time if snoozed. */
export const effectiveDue = (r: Reminder) => new Date(r.status === "snoozed" && r.snoozedUntil ? r.snoozedUntil : r.dueAt);

/** Reminders that need the user now (pending or snoozed, and due). */
export function dueNow(reminders: Reminder[], now: Date): Reminder[] {
  return reminders.filter((r) => (r.status === "pending" || r.status === "snoozed") && effectiveDue(r) <= now).sort((a, b) => effectiveDue(a).getTime() - effectiveDue(b).getTime());
}

export async function markDone(d: JobTrackerDb, id: string): Promise<Reminder | undefined> {
  const r = await d.reminders.get(id);
  if (!r) return undefined;
  await d.reminders.put({ ...r, status: "done", doneAt: nowIso(), updatedAt: nowIso() });
  return r;
}

export async function restoreReminder(d: JobTrackerDb, r: Reminder): Promise<void> {
  await d.reminders.put(r);
}

export const SNOOZE_DAYS = [1, 3, 7] as const;

export interface SnoozeResult {
  previous: Reminder;
  until: Date;
  /** True when the snooze lands after the job's deadline or offer reply date (R7 warning). */
  pastDeadline: boolean;
}

/** Snooze for 1 day, 3 days or 1 week; it returns at the reminder time on that day (R7). */
export async function snooze(d: JobTrackerDb, id: string, days: number, prefs: Prefs, now = new Date()): Promise<SnoozeResult | undefined> {
  const r = await d.reminders.get(id);
  if (!r) return undefined;
  const until = dateDue(addDaysKey(zonedDateKey(now, prefs.timezone), days), prefs);
  const app = r.applicationId ? await d.applications.get(r.applicationId) : undefined;
  const limit = app?.stage === "Wishlist" ? app.deadline : app?.stage === "Offer" ? app.offerReplyBy : undefined;
  const pastDeadline = Boolean(limit && zonedDateKey(until, prefs.timezone) > limit);
  await d.reminders.put({ ...r, status: "snoozed", snoozedUntil: until.toISOString(), updatedAt: nowIso() });
  return { previous: r, until, pastDeadline };
}

/** Custom reminder on any application, contact or task (PRD module 4). */
export async function addCustomReminder(d: JobTrackerDb, opts: { applicationId?: string; targetType: Reminder["targetType"]; targetId: string; dayKey: string; note: string; prefs: Prefs }): Promise<Reminder> {
  const r: Reminder = {
    ...base(),
    id: `custom:${crypto.randomUUID()}`,
    type: "custom",
    targetType: opts.targetType,
    targetId: opts.targetId,
    applicationId: opts.applicationId,
    dueAt: dateDue(opts.dayKey, opts.prefs).toISOString(),
    status: "pending",
    note: opts.note,
  };
  await d.reminders.add(r);
  return r;
}

/**
 * Marks reminders as shown and returns the ones to pop up. Runs under a Web Lock so two tabs
 * cannot take the same reminder, and `shownAt` is stored, so each pop-up appears exactly once (R5).
 */
export async function claimPopups(d: JobTrackerDb, now: Date): Promise<Reminder[]> {
  const run = async () => {
    let claimed: Reminder[] = [];
    await d.transaction("rw", [d.reminders], async () => {
      const due = dueNow(await d.reminders.toArray(), now).filter((r) => !r.shownAt);
      claimed = due;
      if (due.length) await d.reminders.bulkPut(due.map((r) => ({ ...r, shownAt: now.toISOString() })));
    });
    return claimed;
  };
  if (typeof navigator !== "undefined" && navigator.locks) return navigator.locks.request("job-tracker-popups", run);
  return run();
}
