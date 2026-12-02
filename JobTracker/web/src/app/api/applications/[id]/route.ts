import { json, readJson, withUser } from "@/server/http";
import { deleteApplicationFor, getApplication, patchApplication } from "@/server/services";

export async function GET(_req: Request, ctx: RouteContext<"/api/applications/[id]">) {
  const { id } = await ctx.params;
  return withUser(async (db, userId) => {
    const r = await getApplication(db, userId, id);
    return r.ok ? json({ application: r.value }) : json({ error: r.error }, r.status);
  });
}

export async function PATCH(req: Request, ctx: RouteContext<"/api/applications/[id]">) {
  const { id } = await ctx.params;
  return withUser(async (db, userId) => {
    const body = await readJson(req);
    if (!body) return json({ error: "Body must be a JSON object." }, 400);
    const r = await patchApplication(db, userId, id, body);
    return r.ok ? json({ application: r.value }) : json({ error: r.error, fields: r.fields }, r.status);
  }, req);
}

export async function DELETE(req: Request, ctx: RouteContext<"/api/applications/[id]">) {
  const { id } = await ctx.params;
  return withUser(async (db, userId) => {
    const r = await deleteApplicationFor(db, userId, id);
    return r.ok ? json({ deleted: r.value.id }) : json({ error: r.error }, r.status);
  }, req);
}
