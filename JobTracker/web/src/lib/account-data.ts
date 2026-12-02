import { recordTables, type JobTrackerDb } from "./db";

export async function clearPreviousAccountData(db: JobTrackerDb): Promise<void> {
  const dataTables = [...recordTables(db), db.prefs, db.tombstones];
  await db.transaction("rw", [...dataTables, db.meta], async () => {
    await Promise.all(dataTables.map((table) => table.clear()));
    await db.meta.bulkDelete(["lastPushedAt", "lastPulledAt", "lastSyncAt"]);
  });
}
