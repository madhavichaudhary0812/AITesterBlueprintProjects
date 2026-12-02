import { json, readJson, withUser } from "@/server/http";
import { createApplicationFor, listApplications } from "@/server/services";

export async function GET() {
  return withUser(async (db, userId) => json({ applications: await listApplications(db, userId) }));
}

export async function POST(req: Request) {
  return withUser(async (db, userId) => {
    const body = await readJson(req);
    if (!body) return json({ error: "Body must be a JSON object." }, 400);
    const r = await createApplicationFor(db, userId, body);
    return r.ok ? json({ application: r.value }, 201) : json({ error: r.error, fields: r.fields, existing: r.existing }, r.status);
  }, req);
}
