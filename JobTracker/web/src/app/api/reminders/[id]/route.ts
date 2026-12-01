import { json, readJson, withUser } from "@/server/http";
import { patchReminder } from "@/server/services";

/** PATCH /api/reminders/:id — { action: "done" } | { action: "snooze", days: 1 | 3 | 7 } | { action: "shown" } */
export async function PATCH(req: Request, ctx: RouteContext<"/api/reminders/[id]">) {
  const { id } = await ctx.params;
  return withUser(async (db, userId) => {
    const body = await readJson(req);
    if (!body) return json({ error: "Body must be a JSON object." }, 400);
    const r = await patchReminder(db, userId, id, body);
    return r.ok ? json({ reminder: r.value }) : json({ error: r.error }, r.status);
  });
}
