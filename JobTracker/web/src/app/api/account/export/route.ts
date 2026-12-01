import { json, withUser } from "@/server/http";
import { exportAccount } from "@/server/services";

export async function GET() {
  return withUser(async (db, userId) => json(await exportAccount(db, userId), 200, { "Content-Disposition": 'attachment; filename="job-tracker-account.json"' }));
}
