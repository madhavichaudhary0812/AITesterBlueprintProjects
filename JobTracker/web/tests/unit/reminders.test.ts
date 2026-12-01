import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createApplication, moveApplication, type ApplicationInput } from "@/lib/applications";
import { createDb, type JobTrackerDb } from "@/lib/db";
import { DEFAULT_PREFS } from "@/lib/prefs";
import { claimPopups, desiredReminders, dueNow, reconcile, snooze, type EngineInput } from "@/lib/reminders";
import { inQuietHours, shiftOutOfQuietHours, zonedDateKey, zonedHhmm, zonedToUtc } from "@/lib/tz";
import type { Application, Prefs } from "@/lib/types";

const KOLKATA: Prefs = { ...DEFAULT_PREFS, timezone: "Asia/Kolkata" };

let db: JobTrackerDb;
let n = 0;
beforeEach(() => {
  db = createDb(`rem-${++n}`);
});
afterEach(async () => {
  await db.delete();
});

const job = (x: Partial<ApplicationInput> = {}): ApplicationInput => ({
  company: "Acme",
  role: "QA Engineer",
  stage: "Applied",
  source: "Company site",
  locationType: "Remote",
  employmentType: "Full-time",
  ...x,
});

const input = async (prefs: Prefs, now: Date): Promise<EngineInput> => ({
  apps: await db.applications.toArray(),
  interviews: await db.interviews.toArray(),
  contacts: await db.contacts.toArray(),
  tasks: await db.tasks.toArray(),
  prefs,
  now,
});

describe("time zones", () => {
  it("09:00 in Asia/Kolkata is 03:30 UTC", () => {
    expect(zonedToUtc("2026-12-08", "09:00", "Asia/Kolkata").toISOString()).toBe("2026-12-08T03:30:00.000Z");
  });
  it("09:00 in New York is 14:00 UTC in winter and 13:00 UTC in summer (DST)", () => {
    expect(zonedToUtc("2026-03-07", "09:00", "America/New_York").toISOString()).toBe("2026-03-07T14:00:00.000Z");
    expect(zonedToUtc("2026-03-09", "09:00", "America/New_York").toISOString()).toBe("2026-03-09T13:00:00.000Z");
  });
  it("quiet hours wrap past midnight", () => {
    expect(inQuietHours("23:00", "22:00", "08:00")).toBe(true);
    expect(inQuietHours("07:59", "22:00", "08:00")).toBe(true);
    expect(inQuietHours("08:00", "22:00", "08:00")).toBe(false);
  });
});

describe("R4: quiet hours 22:00–08:00", () => {
  it("a reminder due at 23:00 is delivered at 08:00 next morning", () => {
    const due = zonedToUtc("2026-12-08", "23:00", "Asia/Kolkata");
    const moved = shiftOutOfQuietHours(due, "Asia/Kolkata", "22:00", "08:00");
    expect(zonedDateKey(moved, "Asia/Kolkata")).toBe("2026-12-09");
    expect(zonedHhmm(moved, "Asia/Kolkata")).toBe("08:00");
  });
  it("a reminder due at 06:00 is delivered at 08:00 the same morning", () => {
    const moved = shiftOutOfQuietHours(zonedToUtc("2026-12-08", "06:00", "Asia/Kolkata"), "Asia/Kolkata", "22:00", "08:00");
    expect(zonedDateKey(moved, "Asia/Kolkata")).toBe("2026-12-08");
    expect(zonedHhmm(moved, "Asia/Kolkata")).toBe("08:00");
  });
});

describe("R1: follow-up 7 days after applying, at the reminder time", () => {
  it("applied 1 Dec → follow-up due 8 Dec 09:00 local, and 14 days → 15 Dec", async () => {
    await createApplication(db, job({ appliedAt: zonedToUtc("2026-12-01", "15:00", "Asia/Kolkata").toISOString() }));
    const now = new Date("2026-12-02T00:00:00Z");
    const want = desiredReminders(await input(KOLKATA, now));
    const f7 = want.find((w) => w.type === "followUp7")!;
    const f14 = want.find((w) => w.type === "followUp14")!;
    expect(f7.dueAt).toBe("2026-12-08T03:30:00.000Z");
    expect(f14.dueAt).toBe("2026-12-15T03:30:00.000Z");
  });
});

describe("R2: moving on cancels the follow-up", () => {
  it("a follow-up for 8 Dec is cancelled when the job moves to Interviewing on 5 Dec", async () => {
    const { app } = await createApplication(db, job({ appliedAt: zonedToUtc("2026-12-01", "10:00", "Asia/Kolkata").toISOString() }));
    await reconcile(db, await input(KOLKATA, new Date("2026-12-02T00:00:00Z")));
    expect((await db.reminders.toArray()).find((r) => r.type === "followUp7")?.status).toBe("pending");

    await moveApplication(db, app.id, "Interviewing");
    await reconcile(db, await input(KOLKATA, new Date("2026-12-05T00:00:00Z")));
    const fu = (await db.reminders.toArray()).filter((r) => r.type.startsWith("followUp"));
    expect(fu.every((r) => r.status === "cancelled")).toBe(true);
    expect(dueNow(await db.reminders.toArray(), new Date("2026-12-08T05:00:00Z")).filter((r) => r.type.startsWith("followUp"))).toHaveLength(0);
  });
});

describe("R5: exactly once", () => {
  it("two runs for the same due reminder show it once", async () => {
    await createApplication(db, job({ appliedAt: zonedToUtc("2026-12-01", "10:00", "Asia/Kolkata").toISOString() }));
    const now = new Date("2026-12-08T04:00:00Z");
    await reconcile(db, await input(KOLKATA, now));
    const first = await claimPopups(db, now);
    const second = await claimPopups(db, now);
    expect(first.map((r) => r.type)).toEqual(["followUp7"]);
    expect(second).toHaveLength(0);
  });
});

describe("R6: changing timezone keeps the same local time", () => {
  it("a pending 09:00 Kolkata reminder becomes 09:00 London", async () => {
    await createApplication(db, job({ appliedAt: zonedToUtc("2026-12-01", "10:00", "Asia/Kolkata").toISOString() }));
    const now = new Date("2026-12-02T00:00:00Z");
    await reconcile(db, await input(KOLKATA, now));
    const london: Prefs = { ...KOLKATA, timezone: "Europe/London" };
    await reconcile(db, await input(london, now));
    const f7 = (await db.reminders.toArray()).find((r) => r.type === "followUp7")!;
    expect(f7.status).toBe("pending");
    expect(zonedHhmm(new Date(f7.dueAt), "Europe/London")).toBe("09:00");
    expect(f7.dueAt).toBe("2026-12-08T09:00:00.000Z");
  });
});

describe("R7: snooze", () => {
  it("snoozed 3 days returns at the reminder time; past a deadline it warns", async () => {
    const { app } = await createApplication(db, job({ stage: "Wishlist", deadline: "2026-12-04" }));
    const now = new Date("2026-12-02T05:00:00Z");
    await reconcile(db, await input(KOLKATA, now));
    const dl = (await db.reminders.toArray()).find((r) => r.type === "deadline3")!;
    expect(dl.applicationId).toBe(app.id);
    const res = await snooze(db, dl.id, 3, KOLKATA, now);
    expect(res?.pastDeadline).toBe(true);
    const snoozed = await db.reminders.get(dl.id);
    expect(snoozed?.snoozedUntil).toBe("2026-12-05T03:30:00.000Z");
    expect(dueNow([snoozed!], new Date("2026-12-04T12:00:00Z"))).toHaveLength(0);
    expect(dueNow([snoozed!], new Date("2026-12-05T03:30:00Z"))).toHaveLength(1);
  });
});

describe("rules and other reminder types", () => {
  it("turning a rule off cancels its pending reminders; on again restores them", async () => {
    await createApplication(db, job({ appliedAt: zonedToUtc("2026-12-01", "10:00", "Asia/Kolkata").toISOString() }));
    const now = new Date("2026-12-02T00:00:00Z");
    await reconcile(db, await input(KOLKATA, now));
    await reconcile(db, await input({ ...KOLKATA, rules: { ...KOLKATA.rules, followUp: false } }, now));
    expect((await db.reminders.toArray()).filter((r) => r.type.startsWith("followUp")).every((r) => r.status === "cancelled")).toBe(true);
    await reconcile(db, await input(KOLKATA, now));
    expect((await db.reminders.toArray()).find((r) => r.type === "followUp7")?.status).toBe("pending");
  });

  it("interviews get 24 h and 1 h reminders at the exact time", async () => {
    const { app } = await createApplication(db, job({ stage: "Interviewing" }));
    await db.interviews.add({ id: "iv1", applicationId: app.id, round: "Technical", mode: "Video", startsAt: "2026-12-10T09:30:00.000Z", interviewer: "", notes: "", updatedAt: "", deleted: false, isSample: false });
    const want = desiredReminders(await input(KOLKATA, new Date("2026-12-02T00:00:00Z")));
    expect(want.find((w) => w.type === "interview24h")?.dueAt).toBe("2026-12-09T09:30:00.000Z");
    expect(want.find((w) => w.type === "interview1h")?.dueAt).toBe("2026-12-10T08:30:00.000Z");
  });

  it("a task with a due date gets a reminder; finishing the task cancels it", async () => {
    await db.tasks.add({ id: "t1", title: "Send portfolio", dueAt: "2026-12-06", updatedAt: "", deleted: false, isSample: false });
    const now = new Date("2026-12-02T00:00:00Z");
    await reconcile(db, await input(KOLKATA, now));
    expect((await db.reminders.get("task:t1"))?.dueAt).toBe("2026-12-06T03:30:00.000Z");
    await db.tasks.update("t1", { doneAt: now.toISOString() });
    await reconcile(db, await input(KOLKATA, now));
    expect((await db.reminders.get("task:t1"))?.status).toBe("cancelled");
  });

  it("guests get a backup reminder 30 days after first use", async () => {
    const now = new Date("2026-12-02T00:00:00Z");
    await reconcile(db, { ...(await input(KOLKATA, now)), firstUseAt: "2026-11-01T06:00:00.000Z" });
    const b = (await db.reminders.toArray()).find((r) => r.type === "backup");
    expect(b?.dueAt).toBe("2026-12-01T03:30:00.000Z");
    expect(dueNow([b!], now)).toHaveLength(1);
  });

  it("follow-ups are not created for closed jobs", async () => {
    const { app } = await createApplication(db, job({ appliedAt: zonedToUtc("2026-12-01", "10:00", "Asia/Kolkata").toISOString() }));
    await moveApplication(db, app.id, "Rejected");
    const want = desiredReminders(await input(KOLKATA, new Date("2026-12-02T00:00:00Z")));
    expect(want.filter((w) => (w as { applicationId?: string }).applicationId === (app as Application).id)).toHaveLength(0);
  });
});
