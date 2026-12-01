import { json, withUser } from "@/server/http";
import { dueReminders } from "@/server/services";

/** GET /api/reminders?status=due */
export async function GET(req: Request) {
  const status = new URL(req.url).searchParams.get("status");
  if (status !== "due") return json({ error: "Only status=due is supported." }, 400);
  return withUser(async (db, userId) => json({ reminders: await dueReminders(db, userId) }));
}
