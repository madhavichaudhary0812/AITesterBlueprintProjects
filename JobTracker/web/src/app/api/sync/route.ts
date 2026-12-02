import { json, readJson, withUser } from "@/server/http";
import { BadRequest, parseSyncRequest, runSync } from "@/server/sync";

/** POST /api/sync — push this browser's changes, pull everything newer (PRD "Guest mode and sync"). */
export async function POST(req: Request) {
  return withUser(async (db, userId) => {
    const body = await readJson(req);
    try {
      return json(await runSync(db, userId, parseSyncRequest(body)));
    } catch (e) {
      if (e instanceof BadRequest) return json({ error: e.message }, 400);
      throw e;
    }
  }, req);
}
