import { afterEach, beforeEach, expect, it } from "vitest";
import { clearPreviousAccountData } from "@/lib/account-data";
import { createDb, type JobTrackerDb } from "@/lib/db";
import { getMeta, setMeta } from "@/lib/sync";

let db: JobTrackerDb;
beforeEach(() => {
  db = createDb("account-data-switch");
});
afterEach(async () => {
  await db.delete();
});

it("clears the previous account's local records and sync cursors in one transaction", async () => {
  await db.goals.put({
    id: "old-goal",
    updatedAt: "2026-12-01T00:00:00.000Z",
    deleted: false,
    isSample: false,
    title: "Old account goal",
    done: false,
    automatic: false,
  });
  await setMeta(db, "syncedUserId", "old-user");
  await setMeta(db, "lastPushedAt", "2026-12-01T00:00:00.000Z");
  await setMeta(db, "lastPulledAt", "2026-12-01T00:00:00.000Z");
  await setMeta(db, "lastSyncAt", "2026-12-01T00:00:00.000Z");

  await clearPreviousAccountData(db);

  expect(await db.goals.count()).toBe(0);
  expect(await getMeta(db, "syncedUserId")).toBe("old-user");
  expect(await getMeta(db, "lastPushedAt")).toBeUndefined();
  expect(await getMeta(db, "lastPulledAt")).toBeUndefined();
  expect(await getMeta(db, "lastSyncAt")).toBeUndefined();
});
