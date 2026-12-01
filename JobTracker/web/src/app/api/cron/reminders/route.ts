import { runCron } from "@/server/cron";

export const maxDuration = 60;

/** GitHub Actions (POST, every 15 min) and Vercel Cron (GET, daily) call this with the CRON_SECRET. */
export const GET = (req: Request) => runCron(req, "reminders");
export const POST = GET;
