import type { PrismaClient } from "@/generated/prisma/client";
import { formatDay } from "@/lib/dates";
import { DEFAULT_PREFS } from "@/lib/prefs";
import { dueNow, planReconcile } from "@/lib/reminders";
import { describe, type ReminderContext } from "@/lib/reminderText";
import { addDaysKey, inQuietHours, zonedDateKey, zonedHhmm } from "@/lib/tz";
import type { Application, Contact, Interview, Prefs, Reminder, Task } from "@/lib/types";
import { delegate, loadAll, rowToRecord, upsertIfNewer, userPrefs, type SyncRecord } from "./records";
import { unsubscribeUrl, type Sender } from "./mail";

/** Up to 200 reminders per run (PRD reminder engine); a failed send is retried on the next 3 runs, then marked failed. */
const BATCH = 200;
const MAX_ATTEMPTS = 4;
/** Reminders due more than a day ago (e.g. after first sign-in) go in the digest instead of one email each. */
const STALE_MS = 24 * 36e5;

interface UserData {
  prefs: Prefs;
  ctx: ReminderContext;
  apps: Application[];
  interviews: Interview[];
}

async function loadUser(db: PrismaClient, userId: string, storedPrefs: unknown): Promise<UserData & { contacts: Contact[]; tasks: Task[] }> {
  const [apps, interviews, contacts, tasks] = await Promise.all([
    loadAll(db, userId, "applications"),
    loadAll(db, userId, "interviews"),
    loadAll(db, userId, "contacts"),
    loadAll(db, userId, "tasks"),
  ]);
  const a = apps as unknown as Application[];
  const i = interviews as unknown as Interview[];
  const c = contacts as unknown as Contact[];
  const t = tasks as unknown as Task[];
  return {
    prefs: userPrefs(storedPrefs, DEFAULT_PREFS),
    apps: a,
    interviews: i,
    contacts: c,
    tasks: t,
    ctx: { apps: new Map(a.map((x) => [x.id, x])), interviews: new Map(i.map((x) => [x.id, x])), contacts: new Map(c.map((x) => [x.id, x])), tasks: new Map(t.map((x) => [x.id, x])) },
  };
}

/** Creates, re-times and cancels this user's reminders on the server, so they fire even when the app is closed. */
async function reconcileUser(db: PrismaClient, userId: string, data: Awaited<ReturnType<typeof loadUser>>, now: Date): Promise<number> {
  const stored = (await delegate(db, "reminders").findMany({ where: { userId, deleted: false } })).map((r) => rowToRecord(r) as unknown as Reminder);
  // Signed-in users are backed up in the cloud, so no backup reminder (firstUseAt and lastBackupAt left out).
  const puts = planReconcile(stored, { apps: data.apps, interviews: data.interviews, contacts: data.contacts, tasks: data.tasks, prefs: { ...data.prefs, lastBackupAt: undefined }, now });
  for (const r of puts) await upsertIfNewer(db, userId, "reminders", r as unknown as SyncRecord);
  return puts.length;
}

/** Atomically claims due, unsent reminders (FOR UPDATE SKIP LOCKED), so two runs never take the same row (R5). */
async function claimDue(db: PrismaClient, now: Date) {
  return db.$queryRaw<{ userId: string; id: string; emailAttempts: number }[]>`
    UPDATE "Reminder" r SET "emailStatus" = 'sending', "emailClaimedAt" = ${now}, "emailAttempts" = r."emailAttempts" + 1
    WHERE (r."userId", r."id") IN (
      SELECT x."userId", x."id" FROM "Reminder" x JOIN "User" u ON u."id" = x."userId"
      WHERE x."deleted" = false AND x."status" IN ('pending', 'snoozed') AND x."dueAt" <= ${now}
        AND u."emailReminders" = true AND u."email" IS NOT NULL
        AND (x."emailStatus" IS NULL OR x."emailStatus" = 'retry'
             OR (x."emailStatus" = 'sending' AND x."emailClaimedAt" < ${new Date(now.getTime() - 10 * 60_000)}))
      ORDER BY x."dueAt" LIMIT ${BATCH}
      FOR UPDATE OF x SKIP LOCKED)
    RETURNING r."userId", r."id", r."emailAttempts"`;
}

export interface RunResult {
  processed: number;
  sent: number;
  skipped: number;
  failed: number;
  digests: number;
  errors: string[];
}

/** POST /api/cron/reminders: reconcile every user's reminders, email the due ones, then send any digests that are due. */
export async function runReminderJob(db: PrismaClient, send: Sender | null, now = new Date(), job = "reminders"): Promise<RunResult> {
  const run = await db.cronRun.create({ data: { job } });
  const res: RunResult = { processed: 0, sent: 0, skipped: 0, failed: 0, digests: 0, errors: [] };
  const users = await db.user.findMany({ select: { id: true, email: true, prefs: true, emailReminders: true, lastDigestDate: true } });
  const cache = new Map<string, Awaited<ReturnType<typeof loadUser>>>();

  for (const u of users) {
    try {
      const data = await loadUser(db, u.id, u.prefs);
      cache.set(u.id, data);
      res.processed += await reconcileUser(db, u.id, data, now);
    } catch (e) {
      res.errors.push(`reconcile ${u.id}: ${(e as Error).message}`);
    }
  }

  if (send) {
    const claimed = await claimDue(db, now);
    for (const c of claimed) {
      const user = users.find((x) => x.id === c.userId);
      const row = await delegate(db, "reminders").findUnique({ where: { userId_id: { userId: c.userId, id: c.id } } });
      if (!user?.email || !row) continue;
      const r = rowToRecord(row) as unknown as Reminder;
      const data = cache.get(c.userId);
      const app = r.applicationId ? data?.ctx.apps.get(r.applicationId) : undefined;
      const stale = now.getTime() - new Date(r.status === "snoozed" && r.snoozedUntil ? r.snoozedUntil : r.dueAt).getTime() > STALE_MS;
      if (!data || app?.isSample || stale || r.type === "backup") {
        await db.reminder.update({ where: { userId_id: { userId: c.userId, id: c.id } }, data: { emailStatus: "skipped" } });
        res.skipped++;
        continue;
      }
      const v = describe(r, data.ctx, now);
      try {
        await send({ to: user.email, subject: v.company ? `${v.title} · ${v.company}` : v.title, text: `${v.title}${v.company ? ` · ${v.company}` : ""}\n${v.sub}`, messageKey: `reminder-${c.id}`, unsubscribeUrl: unsubscribeUrl(c.userId) });
        await db.reminder.update({ where: { userId_id: { userId: c.userId, id: c.id } }, data: { emailStatus: "sent", emailSentAt: new Date(), lastError: null } });
        res.sent++;
      } catch (e) {
        const final = c.emailAttempts >= MAX_ATTEMPTS;
        await db.reminder.update({ where: { userId_id: { userId: c.userId, id: c.id } }, data: { emailStatus: final ? "failed" : "retry", lastError: (e as Error).message.slice(0, 500) } });
        if (final) res.failed++;
        res.errors.push(`send ${c.id}: ${(e as Error).message}`);
      }
    }

    for (const u of users) {
      const data = cache.get(u.id);
      if (!u.email || !u.emailReminders || !data) continue;
      try {
        if (await sendDigestIfDue(db, u.id, u.email, u.lastDigestDate, data, send, now)) res.digests++;
      } catch (e) {
        res.errors.push(`digest ${u.id}: ${(e as Error).message}`);
      }
    }
  }

  await db.cronRun.update({ where: { id: run.id }, data: { finishedAt: new Date(), processed: res.sent + res.digests, errors: res.errors.length, detail: res.errors.slice(0, 5).join("\n") || null } });
  return res;
}

/** Daily digest at the user's digest time: today's follow-ups, deadlines and interviews (PRD module 4). Never in quiet hours. */
async function sendDigestIfDue(db: PrismaClient, userId: string, email: string, last: string | null, data: UserData, send: Sender, now: Date): Promise<boolean> {
  const { prefs } = data;
  const today = zonedDateKey(now, prefs.timezone);
  const local = zonedHhmm(now, prefs.timezone);
  if (last === today || local < prefs.digestTime || inQuietHours(local, prefs.quietStart, prefs.quietEnd)) return false;
  const stored = (await delegate(db, "reminders").findMany({ where: { userId, deleted: false } })).map((r) => rowToRecord(r) as unknown as Reminder);
  const due = dueNow(stored, now).filter((r) => r.type !== "backup" && !(r.applicationId && data.ctx.apps.get(r.applicationId)?.isSample));
  const weekEnd = addDaysKey(today, 7);
  const deadlines = data.apps.filter((a) => !a.isSample && a.stage === "Wishlist" && a.deadline && a.deadline >= today && a.deadline <= weekEnd);
  const interviews = data.interviews.filter((v) => zonedDateKey(new Date(v.startsAt), prefs.timezone) === today && !data.ctx.apps.get(v.applicationId)?.isSample);
  await db.user.update({ where: { id: userId }, data: { lastDigestDate: today } });
  if (!due.length && !deadlines.length && !interviews.length) return false;
  const lines = [
    ...(due.length ? ["Due today and overdue:", ...due.map((r) => { const v = describe(r, data.ctx, now); return `- ${v.title}${v.company ? ` · ${v.company}` : ""}`; }), ""] : []),
    ...(deadlines.length ? ["Deadlines this week:", ...deadlines.map((a) => `- ${a.company} · ${a.role} · apply by ${a.deadline}`), ""] : []),
    ...(interviews.length ? ["Interviews today:", ...interviews.map((v) => `- ${zonedHhmm(new Date(v.startsAt), prefs.timezone)} ${data.ctx.apps.get(v.applicationId)?.company ?? ""} · ${v.round}`), ""] : []),
  ];
  await send({ to: email, subject: `Your job search today · ${formatDay(now)}`, text: lines.join("\n"), messageKey: `digest-${userId}-${today}`, unsubscribeUrl: unsubscribeUrl(userId) });
  return true;
}
