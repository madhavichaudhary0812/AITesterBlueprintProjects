import type { PrismaClient } from "@/generated/prisma/client";
import { buildApplication, buildEdit, buildMove, findDuplicate, hasErrors, validateApplication, type ApplicationInput, type FieldErrors } from "@/lib/applications";
import { nowIso } from "@/lib/dates";
import { DEFAULT_PREFS } from "@/lib/prefs";
import { dateDue, dueNow } from "@/lib/reminders";
import { STAGES, type Application, type Reminder, type StageName } from "@/lib/types";
import { addDaysKey, zonedDateKey } from "@/lib/tz";
import { delegate, loadAll, rowToRecord, SYNC_TABLES, upsertIfNewer, userPrefs, type SyncRecord, type SyncTable } from "./records";

export type Result<T> = { ok: true; value: T } | { ok: false; status: 400 | 404 | 409; error: string; fields?: FieldErrors };
const notFound = <T>(): Result<T> => ({ ok: false, status: 404, error: "Not found" });

const write = (db: PrismaClient, userId: string, table: SyncTable, rec: object) => upsertIfNewer(db, userId, table, rec as SyncRecord);

/** GET /api/applications — the user's jobs only. */
export async function listApplications(db: PrismaClient, userId: string): Promise<Application[]> {
  return (await loadAll(db, userId, "applications")) as unknown as Application[];
}

/** GET /api/applications/:id — 404 for a job that is missing, deleted or belongs to someone else (S1). */
export async function getApplication(db: PrismaClient, userId: string, id: string): Promise<Result<Application>> {
  const row = await delegate(db, "applications").findUnique({ where: { userId_id: { userId, id } } });
  if (!row || row.deleted) return notFound();
  return { ok: true, value: rowToRecord(row) as unknown as Application };
}

const pickInput = (b: Record<string, unknown>): ApplicationInput => ({
  company: String(b.company ?? ""),
  role: String(b.role ?? ""),
  stage: STAGES.includes(b.stage as StageName) ? (b.stage as StageName) : "Wishlist",
  source: typeof b.source === "string" ? b.source : "Company site",
  locationType: ["Remote", "Hybrid", "On-site"].includes(b.locationType as string) ? (b.locationType as ApplicationInput["locationType"]) : "Remote",
  employmentType: ["Full-time", "Part-time", "Contract", "Internship"].includes(b.employmentType as string) ? (b.employmentType as ApplicationInput["employmentType"]) : "Full-time",
  url: typeof b.url === "string" && b.url ? b.url : undefined,
  city: typeof b.city === "string" && b.city ? b.city : undefined,
  deadline: typeof b.deadline === "string" && b.deadline ? b.deadline : undefined,
  salaryText: typeof b.salaryText === "string" && b.salaryText ? b.salaryText : undefined,
  resume: typeof b.resume === "string" && b.resume ? b.resume : undefined,
  notes: typeof b.notes === "string" && b.notes ? b.notes : undefined,
});

/** POST /api/applications — same validation and duplicate rule as Add job; a duplicate returns 409 with the existing job. */
export async function createApplicationFor(db: PrismaClient, userId: string, body: Record<string, unknown>, source: "manual" | "extension" = "manual"): Promise<Result<Application> & { existing?: Application }> {
  const input = pickInput(body);
  const errors = validateApplication(input);
  if (hasErrors(errors)) return { ok: false, status: 400, error: Object.values(errors).join(". "), fields: errors };
  const apps = await listApplications(db, userId);
  const dup = findDuplicate(apps, input.company, input.role) ?? (input.url ? apps.find((a) => a.url === input.url) : undefined);
  if (dup) return { ok: false, status: 409, error: `Already saved: ${dup.stage}`, existing: dup };
  const minOrder = apps.reduce((m, a) => Math.min(m, a.sortOrder), 0);
  const { app, stageEvent, activity } = buildApplication(input, minOrder - 1, { source });
  await write(db, userId, "applications", app);
  await write(db, userId, "stageEvents", stageEvent);
  await write(db, userId, "activityEvents", activity);
  return { ok: true, value: app };
}

/** PATCH /api/applications/:id — field edits (validated) and/or a stage move (logged). */
export async function patchApplication(db: PrismaClient, userId: string, id: string, body: Record<string, unknown>): Promise<Result<Application>> {
  const found = await getApplication(db, userId, id);
  if (!found.ok) return found;
  let app = found.value;
  const { stage, ...fields } = body;
  if (Object.keys(fields).length) {
    const { errors, next, activity } = buildEdit(app, fields as Partial<Application>);
    if (hasErrors(errors)) return { ok: false, status: 400, error: Object.values(errors).join(". "), fields: errors };
    if (next && activity) {
      await write(db, userId, "applications", next);
      await write(db, userId, "activityEvents", activity);
      app = next;
    }
  }
  if (stage !== undefined) {
    if (!STAGES.includes(stage as StageName)) return { ok: false, status: 400, error: "Unknown stage" };
    if (stage !== app.stage) {
      const { next, stageEvent } = buildMove(app, stage as StageName);
      await write(db, userId, "applications", next);
      await write(db, userId, "stageEvents", stageEvent);
      app = next;
    }
  }
  return { ok: true, value: app };
}

/** DELETE /api/applications/:id — tombstones the job and its history so every device removes them. */
export async function deleteApplicationFor(db: PrismaClient, userId: string, id: string): Promise<Result<{ id: string }>> {
  const found = await getApplication(db, userId, id);
  if (!found.ok) return found;
  const now = nowIso();
  await write(db, userId, "applications", { ...found.value, deleted: true, updatedAt: now });
  for (const table of ["stageEvents", "activityEvents", "interviews"] as const) {
    const rows = await delegate(db, table).findMany({ where: { userId, deleted: false } });
    for (const r of rows.filter((x) => (x.data as { applicationId?: string }).applicationId === id)) {
      await write(db, userId, table, { ...(r.data as object), deleted: true, updatedAt: now });
    }
  }
  return { ok: true, value: { id } };
}

/** GET /api/reminders?status=due — reminders due now for this user (the extension polls this every 5 minutes). */
export async function dueReminders(db: PrismaClient, userId: string, now = new Date()): Promise<Reminder[]> {
  const rows = await delegate(db, "reminders").findMany({ where: { userId, deleted: false, status: { in: ["pending", "snoozed"] }, dueAt: { lte: now } } });
  return dueNow(rows.map((r) => rowToRecord(r) as unknown as Reminder), now);
}

/** PATCH /api/reminders/:id — done, snooze (1, 3 or 7 days) or mark the extension pop-up as shown. */
export async function patchReminder(db: PrismaClient, userId: string, id: string, body: Record<string, unknown>): Promise<Result<Reminder>> {
  const row = await delegate(db, "reminders").findUnique({ where: { userId_id: { userId, id } } });
  if (!row || row.deleted) return notFound();
  const r = rowToRecord(row) as unknown as Reminder;
  const now = new Date();
  let next: Reminder;
  if (body.action === "done") next = { ...r, status: "done", doneAt: now.toISOString(), updatedAt: now.toISOString() };
  else if (body.action === "snooze" && [1, 3, 7].includes(Number(body.days))) {
    const user = await db.user.findUnique({ where: { id: userId }, select: { prefs: true } });
    const prefs = userPrefs(user?.prefs, DEFAULT_PREFS);
    const until = dateDue(addDaysKey(zonedDateKey(now, prefs.timezone), Number(body.days)), prefs);
    next = { ...r, status: "snoozed", snoozedUntil: until.toISOString(), updatedAt: now.toISOString() };
  } else if (body.action === "shown") next = { ...r, shownAt: now.toISOString(), updatedAt: now.toISOString() };
  else return { ok: false, status: 400, error: "action must be done, snooze (days 1, 3 or 7) or shown" };
  await write(db, userId, "reminders", next);
  return { ok: true, value: next };
}

/** GET /api/account/export — every record of this user (PRD module 12). */
export async function exportAccount(db: PrismaClient, userId: string) {
  const user = await db.user.findUnique({ where: { id: userId }, select: { email: true, name: true, createdAt: true, prefs: true, emailReminders: true } });
  const tables: Record<string, SyncRecord[]> = {};
  for (const t of Object.keys(SYNC_TABLES) as SyncTable[]) tables[t] = await loadAll(db, userId, t);
  return { schema: 1, exported: nowIso(), account: user, tables };
}

/**
 * DELETE /api/account — revokes Google access, then deletes the user; every row cascades (D1).
 * Returns whether Google confirmed the revoke.
 */
export async function deleteAccount(db: PrismaClient, userId: string, revoke: (token: string) => Promise<boolean>): Promise<{ revoked: boolean }> {
  const accounts = await db.account.findMany({ where: { userId } });
  let revoked = accounts.length === 0;
  for (const a of accounts) {
    const token = a.refresh_token ?? a.access_token;
    if (token) revoked = (await revoke(token)) || revoked;
  }
  await db.user.delete({ where: { id: userId } });
  return { revoked };
}

export async function revokeGoogleToken(token: string): Promise<boolean> {
  try {
    const r = await fetch("https://oauth2.googleapis.com/revoke", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ token }) });
    return r.ok;
  } catch {
    return false;
  }
}
