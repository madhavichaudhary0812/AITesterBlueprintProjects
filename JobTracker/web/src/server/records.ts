import type { PrismaClient } from "@/generated/prisma/client";
import { effectiveDue } from "@/lib/reminders";
import type { Prefs, Reminder } from "@/lib/types";

/** Browser table name → Prisma model (PRD data model). "resumes" are Document rows. */
export const SYNC_TABLES = {
  applications: "application",
  stageEvents: "stageEvent",
  activityEvents: "activityEvent",
  interviews: "interview",
  contacts: "contact",
  offers: "offer",
  resumes: "document",
  tasks: "task",
  goals: "goal",
  reminders: "reminder",
} as const;
export type SyncTable = keyof typeof SYNC_TABLES;
export const isSyncTable = (t: string): t is SyncTable => Object.prototype.hasOwnProperty.call(SYNC_TABLES, t);

export interface Row {
  userId: string;
  id: string;
  data: unknown;
  updatedAt: Date;
  deleted: boolean;
  syncedAt: Date;
}

/** The subset of a Prisma model delegate the sync code uses; every call is filtered by userId. */
interface Delegate {
  findMany(args: { where: Record<string, unknown>; orderBy?: Record<string, string>; take?: number }): Promise<Row[]>;
  findUnique(args: { where: { userId_id: { userId: string; id: string } } }): Promise<Row | null>;
  upsert(args: { where: { userId_id: { userId: string; id: string } }; create: Record<string, unknown>; update: Record<string, unknown> }): Promise<Row>;
}

export function delegate(db: PrismaClient, table: SyncTable): Delegate {
  return (db as unknown as Record<string, Delegate>)[SYNC_TABLES[table]];
}

/** A record as the browser stores it: SyncFields plus its own fields. */
export interface SyncRecord {
  id: string;
  updatedAt: string;
  deleted?: boolean;
  [k: string]: unknown;
}

/** Extra columns kept for reminders so the server can query them; dueAt is the *effective* due time (snooze included). */
export function reminderColumns(r: Reminder) {
  return { type: r.type, status: r.status, dueAt: effectiveDue(r) };
}

/** Writes a record if it is newer than the stored copy (newer updatedAt wins, PRD "Guest mode and sync"). */
export async function upsertIfNewer(db: PrismaClient, userId: string, table: SyncTable, rec: SyncRecord): Promise<boolean> {
  const d = delegate(db, table);
  const key = { userId_id: { userId, id: rec.id } };
  const existing = await d.findUnique({ where: key });
  const incoming = new Date(rec.updatedAt);
  if (existing && existing.updatedAt >= incoming) return false;
  const deleted = Boolean(rec.deleted);
  const base: Record<string, unknown> = { data: rec, updatedAt: incoming, deleted };
  if (table === "reminders") {
    const r = rec as unknown as Reminder;
    Object.assign(base, reminderColumns(r));
    const prev = existing?.data as Reminder | undefined;
    // A new snooze time means the reminder should be emailed again when it comes back.
    if (!prev || prev.snoozedUntil !== r.snoozedUntil || prev.dueAt !== r.dueAt) Object.assign(base, { emailStatus: null, emailAttempts: 0 });
  }
  await d.upsert({ where: key, create: { userId, id: rec.id, ...base }, update: base });
  return true;
}

export function rowToRecord(row: Row): SyncRecord {
  return { ...(row.data as SyncRecord), deleted: row.deleted };
}

export async function loadAll(db: PrismaClient, userId: string, table: SyncTable): Promise<SyncRecord[]> {
  return (await delegate(db, table).findMany({ where: { userId, deleted: false } })).map(rowToRecord);
}

export function userPrefs(stored: unknown, fallback: Prefs): Prefs {
  const p = (stored ?? {}) as Partial<Prefs>;
  return { ...fallback, ...p, id: "prefs", rules: { ...fallback.rules, ...(p.rules ?? {}) } };
}
