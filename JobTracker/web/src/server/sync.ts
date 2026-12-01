import type { PrismaClient } from "@/generated/prisma/client";
import { delegate, isSyncTable, rowToRecord, SYNC_TABLES, upsertIfNewer, type SyncRecord, type SyncTable } from "./records";

/** POST /api/sync body: changes since the browser's last push, plus the server time it last pulled. */
export interface SyncRequest {
  since: string | null;
  changes: Partial<Record<SyncTable, SyncRecord[]>>;
  prefs?: SyncRecord | null;
}

export interface SyncResponse {
  now: string;
  accepted: number;
  changes: Partial<Record<SyncTable, SyncRecord[]>>;
  prefs: SyncRecord | null;
}

export class BadRequest extends Error {}

const MAX_RECORDS = 5000;
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;

function validRecord(r: unknown): r is SyncRecord {
  if (typeof r !== "object" || r === null) return false;
  const x = r as Record<string, unknown>;
  return typeof x.id === "string" && x.id.length > 0 && x.id.length <= 200 && typeof x.updatedAt === "string" && ISO.test(x.updatedAt);
}

/** Validates the request shape; throws BadRequest with a readable message. */
export function parseSyncRequest(body: unknown): SyncRequest {
  if (typeof body !== "object" || body === null) throw new BadRequest("Body must be a JSON object.");
  const b = body as Record<string, unknown>;
  const since = b.since === null || b.since === undefined ? null : String(b.since);
  if (since !== null && Number.isNaN(Date.parse(since))) throw new BadRequest("since must be an ISO date.");
  const changes: SyncRequest["changes"] = {};
  let count = 0;
  const raw = (b.changes ?? {}) as Record<string, unknown>;
  if (typeof raw !== "object" || raw === null) throw new BadRequest("changes must be an object.");
  for (const [table, list] of Object.entries(raw)) {
    if (!isSyncTable(table)) throw new BadRequest(`Unknown table ${table}.`);
    if (!Array.isArray(list) || !list.every(validRecord)) throw new BadRequest(`Invalid records in ${table}.`);
    count += list.length;
    changes[table] = list;
  }
  if (count > MAX_RECORDS) throw new BadRequest(`Too many records in one sync (limit ${MAX_RECORDS}).`);
  const prefs = b.prefs === undefined || b.prefs === null ? null : b.prefs;
  if (prefs !== null && !validRecord(prefs)) throw new BadRequest("Invalid prefs.");
  return { since, changes, prefs: prefs as SyncRecord | null };
}

/** Applies the browser's changes for this user only, then returns everything changed since `since` (S1: always scoped by userId). */
export async function runSync(db: PrismaClient, userId: string, req: SyncRequest): Promise<SyncResponse> {
  const now = new Date();
  let accepted = 0;
  for (const [table, list] of Object.entries(req.changes) as [SyncTable, SyncRecord[]][]) {
    for (const rec of list) if (await upsertIfNewer(db, userId, table, rec)) accepted++;
  }

  const user = await db.user.findUnique({ where: { id: userId }, select: { prefs: true, prefsUpdatedAt: true } });
  if (req.prefs) {
    const storedAt = (user?.prefs as SyncRecord | null)?.updatedAt;
    if (!storedAt || storedAt < req.prefs.updatedAt) {
      await db.user.update({ where: { id: userId }, data: { prefs: req.prefs as object, prefsUpdatedAt: new Date() } });
      accepted++;
    }
  }

  const since = req.since ? new Date(req.since) : null;
  const changes: SyncResponse["changes"] = {};
  for (const table of Object.keys(SYNC_TABLES) as SyncTable[]) {
    const rows = await delegate(db, table).findMany({ where: since ? { userId, syncedAt: { gt: since } } : { userId, deleted: false } });
    if (rows.length) changes[table] = rows.map(rowToRecord);
  }
  const fresh = await db.user.findUnique({ where: { id: userId }, select: { prefs: true, prefsUpdatedAt: true } });
  const prefsChanged = fresh?.prefs && (!since || (fresh.prefsUpdatedAt && fresh.prefsUpdatedAt > since));
  return { now: now.toISOString(), accepted, changes, prefs: prefsChanged ? (fresh!.prefs as SyncRecord) : null };
}
