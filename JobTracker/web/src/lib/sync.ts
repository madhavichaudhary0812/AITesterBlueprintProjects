import type { Transaction } from "dexie";
import type { JobTrackerDb } from "./db";
import { recordTables } from "./db";
import { nowIso } from "./dates";
import type { Prefs } from "./types";

/**
 * Browser side of sync (PRD "Guest mode and sync"): the browser copy is always written first; when
 * signed in, changes are pushed to POST /api/sync and newer changes are pulled back. Newer updatedAt wins.
 */

type Rec = { id: string; updatedAt: string; deleted?: boolean };
type Remote = Transaction & { __remote?: boolean };
const isRemote = (t: Transaction) => Boolean((t as Remote).__remote);

/** Stamps every local write with a fresh updatedAt and records deletes, except writes that came from the server. */
export function installSyncHooks(d: JobTrackerDb): void {
  for (const table of recordTables(d)) {
    table.hook("creating", (_key, obj, trans) => {
      if (!isRemote(trans)) (obj as Rec).updatedAt = nowIso();
    });
    table.hook("updating", (_mods, _key, _obj, trans) => (isRemote(trans) ? undefined : { updatedAt: nowIso() }));
    table.hook("deleting", (key, _obj, trans) => {
      if (isRemote(trans)) return;
      const t = trans as Remote & { __tombs?: { table: string; id: string }[] };
      if (!t.__tombs) {
        t.__tombs = [];
        const list = t.__tombs;
        trans.on("complete", () => {
          const at = nowIso();
          void d.tombstones.bulkPut(list.map((x) => ({ key: `${x.table}:${x.id}`, table: x.table, id: x.id, deletedAt: at })));
        });
      }
      t.__tombs.push({ table: table.name, id: String(key) });
    });
  }
  d.prefs.hook("updating", (_m, _k, _o, trans) => (isRemote(trans) ? undefined : { updatedAt: nowIso() }));
}

export async function getMeta(d: JobTrackerDb, key: string): Promise<string | undefined> {
  return (await d.meta.get(key))?.value;
}
export const setMeta = (d: JobTrackerDb, key: string, value: string) => d.meta.put({ key, value });

export interface SyncPayload {
  since: string | null;
  changes: Record<string, Rec[]>;
  prefs: Rec | null;
}

/** Everything changed since the last push, plus deletes. A full push (first sign-in) sends every record. */
export async function collectChanges(d: JobTrackerDb, full = false): Promise<{ payload: SyncPayload; tombKeys: string[] }> {
  const lastPush = full ? "" : ((await getMeta(d, "lastPushedAt")) ?? "");
  const changes: Record<string, Rec[]> = {};
  for (const t of recordTables(d)) {
    const rows = (await t.toArray()) as unknown as Rec[];
    const changed = rows.filter((r) => r.updatedAt > lastPush);
    if (changed.length) changes[t.name] = changed;
  }
  const tombs = await d.tombstones.toArray();
  for (const tb of tombs) (changes[tb.table] ??= []).push({ id: tb.id, updatedAt: tb.deletedAt, deleted: true });
  const prefs = (await d.prefs.get("prefs")) as unknown as Rec | undefined;
  return {
    payload: { since: full ? null : ((await getMeta(d, "lastPulledAt")) ?? null), changes, prefs: prefs && prefs.updatedAt > lastPush ? prefs : null },
    tombKeys: tombs.map((t) => t.key),
  };
}

export interface SyncResult {
  now: string;
  changes: Record<string, Rec[]>;
  prefs: Rec | null;
}

/** Applies server changes without re-stamping them: a newer record wins, a delete wins unless the local copy is newer. */
export async function applyRemote(d: JobTrackerDb, res: SyncResult): Promise<number> {
  let applied = 0;
  const tables = recordTables(d);
  await d.transaction("rw", [...tables, d.prefs], async (tx) => {
    (tx as Remote).__remote = true;
    for (const t of tables) {
      const list = res.changes[t.name];
      if (!list?.length) continue;
      const tb = t as unknown as { bulkGet(k: string[]): Promise<(Rec | undefined)[]>; bulkPut(r: Rec[]): Promise<unknown>; bulkDelete(k: string[]): Promise<unknown> };
      const local = await tb.bulkGet(list.map((r) => r.id));
      const puts: Rec[] = [];
      const dels: string[] = [];
      list.forEach((r, i) => {
        const l = local[i];
        if (r.deleted) {
          if (l && l.updatedAt <= r.updatedAt) dels.push(r.id);
        } else if (!l || r.updatedAt >= l.updatedAt) puts.push({ ...r, deleted: false });
      });
      if (puts.length) await tb.bulkPut(puts);
      if (dels.length) await tb.bulkDelete(dels);
      applied += puts.length + dels.length;
    }
    if (res.prefs) {
      const local = (await d.prefs.get("prefs")) as unknown as Rec | undefined;
      if (!local || res.prefs.updatedAt > local.updatedAt) {
        await d.prefs.put(res.prefs as unknown as Prefs);
        applied++;
      }
    }
  });
  return applied;
}

export type Fetcher = (body: SyncPayload) => Promise<SyncResult>;

export const httpFetcher: Fetcher = async (body) => {
  const r = await fetch("/api/sync", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  if (!r.ok) throw new Error(`Sync failed (${r.status})`);
  return (await r.json()) as SyncResult;
};

/** One sync round: push, pull, apply, remember the server time. */
export async function syncOnce(d: JobTrackerDb, fetcher: Fetcher = httpFetcher, full = false): Promise<number> {
  const started = nowIso();
  const { payload, tombKeys } = await collectChanges(d, full);
  const res = await fetcher(payload);
  const applied = await applyRemote(d, res);
  await d.tombstones.bulkDelete(tombKeys);
  await setMeta(d, "lastPushedAt", started);
  await setMeta(d, "lastPulledAt", res.now);
  await setMeta(d, "lastSyncAt", nowIso());
  return applied;
}
