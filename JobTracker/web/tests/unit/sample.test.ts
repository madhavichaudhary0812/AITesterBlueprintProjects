import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createDb, type JobTrackerDb } from "@/lib/db";
import {
  buildSampleData,
  clearAllRecords,
  loadSampleData,
  refreshLegacySampleApplications,
  removeSampleData,
  restoreSnapshot,
  takeSnapshot,
} from "@/lib/sample";
import type { Application } from "@/lib/types";

const TODAY = new Date(2026, 11, 2);
let db: JobTrackerDb;
let n = 0;

const realJob = (id: string, company: string): Application => ({
  id,
  company,
  role: "QA Engineer",
  locationType: "Remote",
  source: "Company site",
  employmentType: "Full-time",
  stage: "Wishlist",
  priority: 1,
  tags: [],
  sortOrder: 0,
  lastActivityAt: TODAY.toISOString(),
  updatedAt: TODAY.toISOString(),
  deleted: false,
  isSample: false,
});

beforeEach(() => {
  db = createDb(`test-${++n}`);
});
afterEach(async () => {
  await db.delete();
});

describe("SD1: sample data", () => {
  it("removes only sample records and keeps the 2 real jobs", async () => {
    await loadSampleData(db, TODAY);
    await db.applications.bulkAdd([realJob("real-1", "Acme"), realJob("real-2", "Globex")]);
    expect(await db.applications.count()).toBe(20);

    const removed = await removeSampleData(db);

    expect(removed).toBe(18);
    const left = await db.applications.toArray();
    expect(left.map((a) => a.id).sort()).toEqual(["real-1", "real-2"]);
    for (const table of [db.stageEvents, db.interviews, db.contacts, db.offers, db.resumes, db.tasks, db.goals]) {
      expect(await table.count()).toBe(0);
    }
  });

  it("never duplicates when loaded twice", async () => {
    expect(await loadSampleData(db, TODAY)).toBe(18);
    expect(await loadSampleData(db, TODAY)).toBe(0);
    expect(await db.applications.count()).toBe(18);
    expect(await db.interviews.count()).toBe(6);
    expect(await db.contacts.count()).toBe(5);
    expect(await db.offers.count()).toBe(2);
  });

  it("tags every sample record as sample", async () => {
    const s = buildSampleData(TODAY);
    const all = [...s.applications, ...s.stageEvents, ...s.interviews, ...s.contacts, ...s.offers, ...s.resumes, ...s.tasks, ...s.goals];
    expect(all.every((r) => r.isSample && !r.deleted)).toBe(true);
  });
});

describe("sample dates are relative to today", () => {
  it("matches the prototype when today is 2 Dec 2026", () => {
    const s = buildSampleData(TODAY);
    const payoneer = s.applications.find((a) => a.company === "Payoneer");
    expect(payoneer?.stage).toBe("Applied");
    expect(new Date(payoneer?.appliedAt ?? "").getDate()).toBe(25);
    expect(s.applications.find((a) => a.company === "IBM")?.deadline).toBe("2026-12-04");
    expect(s.applications.find((a) => a.company === "Konrad")?.offerReplyBy).toBe("2026-12-09");
  });

  it("shifts with the current date", () => {
    const s = buildSampleData(new Date(2027, 0, 10));
    expect(s.applications.find((a) => a.company === "IBM")?.deadline).toBe("2027-01-12");
  });

  it("keeps a stage history that ends in the current stage", () => {
    const s = buildSampleData(TODAY);
    for (const a of s.applications) {
      const events = s.stageEvents.filter((e) => e.applicationId === a.id);
      expect(events.at(-1)?.toStage).toBe(a.stage);
      expect(events[0].fromStage).toBeNull();
    }
  });

  it("provides senior QA roles, private practice questions, and measurable goals", () => {
    const s = buildSampleData(TODAY);
    expect(s.applications).toHaveLength(18);
    expect(s.applications.every((app) => /QA|SDET|Quality|Test/i.test(app.role))).toBe(true);
    expect(s.interviews.flatMap((interview) => interview.questions ?? []).some((question) => /Playwright|automation strategy/i.test(question.question))).toBe(true);
    expect(s.goals.every((goal) => typeof goal.progress === "number" && typeof goal.target === "number")).toBe(true);
    expect(s.contacts.some((contact) => /QA|quality/i.test(contact.role))).toBe(true);
  });

  it("refreshes old sample job titles without changing real or edited applications", async () => {
    const sample = buildSampleData(TODAY).applications;
    const oldSample = { ...sample[0], company: "Kestrel Pay", role: "Product Designer", notes: "Keep this sample note." };
    const realJob = { ...sample[1], role: "My custom role", isSample: false };
    await db.applications.bulkAdd([oldSample, realJob]);

    expect(await refreshLegacySampleApplications(db, TODAY)).toBe(1);
    expect(await db.applications.get(oldSample.id)).toMatchObject({
      company: "Payoneer",
      role: "QA Lead",
      notes: "Keep this sample note.",
    });
    expect((await db.applications.get(realJob.id))?.role).toBe("My custom role");
    expect(await refreshLegacySampleApplications(db, TODAY)).toBe(0);
  });
});

describe("clear all records", () => {
  it("clears everything and the snapshot restores it unchanged", async () => {
    await loadSampleData(db, TODAY);
    const before = await db.applications.toArray();
    const snap = await takeSnapshot(db);

    await clearAllRecords(db);
    expect(await db.applications.count()).toBe(0);

    await restoreSnapshot(db, snap);
    expect(await db.applications.toArray()).toEqual(before);
  });
});
