import { runCron } from "@/server/cron";

export const maxDuration = 60;

/** Daily catch-up sweep and digest (Vercel Cron). Runs the same job as /api/cron/reminders. */
export const GET = (req: Request) => runCron(req, "digest");
export const POST = GET;
