import Dexie, { type EntityTable } from "dexie";
import type {
  ActivityEvent,
  Application,
  Contact,
  Goal,
  Interview,
  Offer,
  Prefs,
  Reminder,
  ResumeVersion,
  StageEvent,
  Task,
} from "./types";

export type JobTrackerDb = Dexie & {
  applications: EntityTable<Application, "id">;
  stageEvents: EntityTable<StageEvent, "id">;
  activityEvents: EntityTable<ActivityEvent, "id">;
  interviews: EntityTable<Interview, "id">;
  contacts: EntityTable<Contact, "id">;
  offers: EntityTable<Offer, "id">;
  resumes: EntityTable<ResumeVersion, "id">;
  tasks: EntityTable<Task, "id">;
  goals: EntityTable<Goal, "id">;
  prefs: EntityTable<Prefs, "id">;
  reminders: EntityTable<Reminder, "id">;
  /** Local-only sync bookkeeping (never synced). */
  meta: EntityTable<MetaEntry, "key">;
  tombstones: EntityTable<Tombstone, "key">;
};

export interface MetaEntry {
  key: string;
  value: string;
}

/** A record deleted in this browser that the server has not heard about yet. */
export interface Tombstone {
  key: string;
  table: string;
  id: string;
  deletedAt: string;
}

/**
 * Boolean fields (isSample, deleted) are not indexed: IndexedDB cannot use
 * booleans as keys, so they are filtered in memory instead.
 */
export function createDb(name = "job-tracker"): JobTrackerDb {
  const db = new Dexie(name) as JobTrackerDb;
  db.version(1).stores({
    applications: "id, company, stage, source, updatedAt",
    stageEvents: "id, applicationId, changedAt",
    interviews: "id, applicationId, startsAt",
    contacts: "id, company",
    offers: "id, applicationId",
    resumes: "id, label",
    tasks: "id, applicationId, dueAt",
    goals: "id",
    prefs: "id",
  });
  db.version(2).stores({
    activityEvents: "id, applicationId, at",
  });
  db.version(3).stores({
    reminders: "id, type, targetId, applicationId, dueAt, status",
  });
  db.version(4).stores({
    meta: "key",
    tombstones: "key",
  });
  return db;
}

export const db = createDb();

/** Tables holding user records (everything except preferences). */
export function recordTables(d: JobTrackerDb) {
  return [
    d.applications,
    d.stageEvents,
    d.activityEvents,
    d.interviews,
    d.contacts,
    d.offers,
    d.resumes,
    d.tasks,
    d.goals,
    d.reminders,
  ] as const;
}
