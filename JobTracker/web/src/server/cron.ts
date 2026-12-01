import { timingSafeEqual } from "node:crypto";
import { features } from "./config";
import { prisma } from "./db";
import { runReminderJob } from "./engine";
import { json } from "./http";
import { gmailSender } from "./mail";

/** Vercel Cron sends "Authorization: Bearer <CRON_SECRET>"; GitHub Actions sends the same header. */
export function cronAuthorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const got = Buffer.from(req.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}

export async function runCron(req: Request, job: "reminders" | "digest") {
  if (!cronAuthorized(req)) return json({ error: "Unauthorized" }, 401);
  if (!features.database) return json({ error: "DATABASE_URL is not set" }, 503);
  const result = await runReminderJob(prisma(), features.email ? gmailSender() : null, new Date(), job);
  return json({ ok: true, ...result, errors: result.errors.length });
}
