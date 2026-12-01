import type { JobTrackerDb } from "./db";
import { nowIso, toDateKey } from "./dates";
import { CLOSED_STAGES } from "./stages";
import type { ActivityEvent, Application, Interview, StageEvent, StageName } from "./types";

export type ApplicationInput = Omit<Application, "id" | "updatedAt" | "deleted" | "isSample" | "sortOrder" | "lastActivityAt" | "tags" | "priority"> & {
  tags?: string[];
  priority?: Application["priority"];
};

export type FieldErrors = Partial<Record<keyof Application, string>>;

const isDateKey = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(new Date(`${v}T00:00:00`).getTime());

/** PRD "Validation and import rules": company and role required; salary min ≤ max; applied date not in the future; dates valid. */
export function validateApplication(a: Partial<Application>, today = new Date()): FieldErrors {
  const e: FieldErrors = {};
  if (!a.company?.trim()) e.company = "Company is required";
  if (!a.role?.trim()) e.role = "Role is required";
  if (a.salaryMin !== undefined && a.salaryMax !== undefined && a.salaryMin > a.salaryMax) e.salaryMin = "Salary minimum must not be more than the maximum";
  if (a.deadline && !isDateKey(a.deadline)) e.deadline = "Enter a valid date";
  if (a.offerReplyBy && !isDateKey(a.offerReplyBy)) e.offerReplyBy = "Enter a valid date";
  if (a.appliedAt) {
    const d = new Date(a.appliedAt);
    if (Number.isNaN(d.getTime())) e.appliedAt = "Enter a valid date";
    else if (toDateKey(d) > toDateKey(today)) e.appliedAt = "Applied date can't be in the future";
  }
  return e;
}

export const hasErrors = (e: FieldErrors) => Object.keys(e).length > 0;

/** Duplicate = same company and role, ignoring case and spaces at the ends. */
export function findDuplicate(apps: Application[], company: string, role: string, exceptId?: string): Application | undefined {
  const k = (s: string) => s.trim().toLowerCase();
  return apps.find((a) => a.id !== exceptId && !a.deleted && k(a.company) === k(company) && k(a.role) === k(role));
}

const base = () => ({ updatedAt: nowIso(), deleted: false, isSample: false });
const uid = () => crypto.randomUUID();

/** Date applied is set when a job is created in, or moved out of Wishlist to, an active stage. */
const setsAppliedDate = (from: StageName | null, to: StageName) => (from === null || from === "Wishlist") && to !== "Wishlist" && !CLOSED_STAGES.includes(to);

export interface CreateResult {
  app: Application;
  interview?: Interview;
}

export interface NewApplication {
  app: Application;
  stageEvent: StageEvent;
  activity: ActivityEvent;
  interview?: Interview;
}

type CreateOpts = { interview?: { round: string; startsAt: string }; source?: "manual" | "import" | "extension" };

/** Pure: the records a new job creates (shared by the browser and the REST API). */
export function buildApplication(input: ApplicationInput, sortOrder: number, opts: CreateOpts = {}): NewApplication {
  const now = nowIso();
  const app: Application = {
    ...input,
    ...base(),
    id: uid(),
    company: input.company.trim(),
    role: input.role.trim(),
    tags: input.tags ?? [],
    priority: input.priority ?? 1,
    appliedAt: input.appliedAt ?? (setsAppliedDate(null, input.stage) ? now : undefined),
    sortOrder,
    lastActivityAt: now,
  };
  const imported = opts.source === "import";
  const stageEvent: StageEvent = { ...base(), id: uid(), applicationId: app.id, fromStage: null, toStage: app.stage, changedAt: now };
  const activity: ActivityEvent = { ...base(), id: uid(), applicationId: app.id, kind: imported ? "imported" : "created", detail: imported ? "Imported" : `Added to ${app.stage}`, at: now };
  const interview: Interview | undefined = opts.interview
    ? { ...base(), id: uid(), applicationId: app.id, round: opts.interview.round, mode: "Video", startsAt: opts.interview.startsAt, interviewer: "", notes: "" }
    : undefined;
  return { app, stageEvent, activity, interview };
}

export async function createApplication(d: JobTrackerDb, input: ApplicationInput, opts: CreateOpts = {}): Promise<CreateResult> {
  const minOrder = (await d.applications.toArray()).reduce((m, a) => Math.min(m, a.sortOrder), 0);
  const { app, stageEvent, activity, interview } = buildApplication(input, minOrder - 1, opts);
  await d.transaction("rw", [d.applications, d.stageEvents, d.activityEvents, d.interviews], async () => {
    await d.applications.add(app);
    await d.stageEvents.add(stageEvent);
    await d.activityEvents.add(activity);
    if (interview) await d.interviews.add(interview);
  });
  return { app, interview };
}

/** Pure: the moved job and its stage event. Date applied is set when it leaves Wishlist (A1). */
export function buildMove(app: Application, to: StageName): { next: Application; stageEvent: StageEvent } {
  const now = nowIso();
  const next: Application = { ...app, stage: to, appliedAt: app.appliedAt ?? (setsAppliedDate(app.stage, to) ? now : undefined), lastActivityAt: now, updatedAt: now };
  return { next, stageEvent: { ...base(), id: uid(), applicationId: app.id, fromStage: app.stage, toStage: to, changedAt: now } };
}

/** Any stage can move to any other; every move is logged (PRD). Returns the previous record for Undo. */
export async function moveApplication(d: JobTrackerDb, id: string, to: StageName): Promise<Application | undefined> {
  const app = await d.applications.get(id);
  if (!app || app.stage === to) return undefined;
  const { next, stageEvent } = buildMove(app, to);
  await d.transaction("rw", [d.applications, d.stageEvents], async () => {
    await d.applications.put(next);
    await d.stageEvents.add(stageEvent);
  });
  return app;
}

/** Undo a move: restore the record and drop the stage event it created. */
export async function undoMove(d: JobTrackerDb, previous: Application): Promise<void> {
  await d.transaction("rw", [d.applications, d.stageEvents], async () => {
    const events = await d.stageEvents.where("applicationId").equals(previous.id).sortBy("changedAt");
    const last = events.at(-1);
    if (last && last.fromStage === previous.stage) await d.stageEvents.delete(last.id);
    await d.applications.put(previous);
  });
}

const FIELD_LABELS: Partial<Record<keyof Application, string>> = {
  company: "company", role: "role", url: "job link", locationType: "work mode", city: "city", source: "source",
  employmentType: "employment type", deadline: "apply-by date", appliedAt: "applied date", priority: "priority",
  salaryMin: "salary minimum", salaryMax: "salary maximum", salaryText: "salary", expectedCtc: "expected CTC",
  offeredCtc: "offered CTC", noticePeriod: "notice period", referral: "referral", resume: "resume", tags: "tags",
  notes: "notes", nextAction: "next action", offerReplyBy: "offer reply-by date", reason: "reason",
};

/** Fields a client may edit (everything except identity, sync and computed fields). */
const EDITABLE = new Set<keyof Application>(Object.keys(FIELD_LABELS) as (keyof Application)[]);

/** Pure: applies an edit with the same validation as Add job. Unknown or read-only fields are ignored. */
export function buildEdit(app: Application, patch: Partial<Application>): { errors: FieldErrors; next?: Application; activity?: ActivityEvent } {
  const rest = Object.fromEntries(Object.entries(patch).filter(([k]) => EDITABLE.has(k as keyof Application))) as Partial<Application>;
  const next: Application = { ...app, ...rest };
  if (typeof next.company === "string") next.company = next.company.trim();
  if (typeof next.role === "string") next.role = next.role.trim();
  const errors = validateApplication(next);
  if (hasErrors(errors)) return { errors };
  const changed = (Object.keys(rest) as (keyof Application)[]).filter((k) => JSON.stringify(app[k]) !== JSON.stringify(next[k]));
  if (!changed.length) return { errors: {} };
  const now = nowIso();
  next.updatedAt = now;
  next.lastActivityAt = now;
  const onlyNotes = changed.length === 1 && changed[0] === "notes";
  const activity: ActivityEvent = { ...base(), id: uid(), applicationId: app.id, kind: onlyNotes ? "note" : "edited", detail: onlyNotes ? "Notes updated" : `Edited ${changed.map((k) => FIELD_LABELS[k] ?? k).join(", ")}`, at: now };
  return { errors: {}, next, activity };
}

/** Edits fields with the same validation as Add job. Stage changes go through moveApplication. */
export async function updateApplication(d: JobTrackerDb, id: string, patch: Partial<Application>): Promise<FieldErrors> {
  const app = await d.applications.get(id);
  if (!app) return {};
  const { errors, next, activity } = buildEdit(app, patch);
  if (hasErrors(errors) || !next || !activity) return errors;
  await d.transaction("rw", [d.applications, d.activityEvents], async () => {
    await d.applications.put(next);
    await d.activityEvents.add(activity);
  });
  return {};
}

export interface DeletedBundle {
  app: Application;
  stageEvents: StageEvent[];
  activityEvents: ActivityEvent[];
  interviews: Interview[];
}

/** Deletes a job and its history; the returned bundle restores it unchanged (X1). */
export async function deleteApplication(d: JobTrackerDb, id: string): Promise<DeletedBundle | undefined> {
  const app = await d.applications.get(id);
  if (!app) return undefined;
  let bundle: DeletedBundle | undefined;
  await d.transaction("rw", [d.applications, d.stageEvents, d.activityEvents, d.interviews], async () => {
    bundle = {
      app,
      stageEvents: await d.stageEvents.where("applicationId").equals(id).toArray(),
      activityEvents: await d.activityEvents.where("applicationId").equals(id).toArray(),
      interviews: await d.interviews.where("applicationId").equals(id).toArray(),
    };
    await d.stageEvents.where("applicationId").equals(id).delete();
    await d.activityEvents.where("applicationId").equals(id).delete();
    await d.interviews.where("applicationId").equals(id).delete();
    await d.applications.delete(id);
  });
  return bundle;
}

export async function restoreApplication(d: JobTrackerDb, b: DeletedBundle): Promise<void> {
  await d.transaction("rw", [d.applications, d.stageEvents, d.activityEvents, d.interviews], async () => {
    await d.applications.put(b.app);
    await d.stageEvents.bulkPut(b.stageEvents);
    await d.activityEvents.bulkPut(b.activityEvents);
    await d.interviews.bulkPut(b.interviews);
  });
}

/** Places `id` just before `beforeId` in manual order (reorder within a column). */
export async function reorderBefore(d: JobTrackerDb, id: string, beforeId: string): Promise<void> {
  const all = (await d.applications.toArray()).sort((a, b) => a.sortOrder - b.sortOrder);
  const moving = all.find((a) => a.id === id);
  if (!moving || id === beforeId) return;
  const rest = all.filter((a) => a.id !== id);
  const at = rest.findIndex((a) => a.id === beforeId);
  rest.splice(at < 0 ? rest.length : at, 0, moving);
  await d.applications.bulkPut(rest.map((a, i) => ({ ...a, sortOrder: i })));
}
