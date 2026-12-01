import { signOut } from "@/auth";
import { features } from "@/server/config";
import { json, readJson, withUser } from "@/server/http";
import { deleteAccount, revokeGoogleToken } from "@/server/services";

/** GET /api/account — who is signed in, for the account card and Connected access. 401 when signed out. */
export async function GET() {
  return withUser(async (db, userId) => {
    const u = await db.user.findUnique({ where: { id: userId }, select: { email: true, name: true, image: true, emailReminders: true, createdAt: true, accounts: { select: { provider: true, createdAt: true } }, consents: true } });
    if (!u) return json({ error: "Sign in required" }, 401);
    return json({ id: userId, email: u.email, name: u.name, image: u.image, emailReminders: u.emailReminders, emailAvailable: features.email, googleSince: u.accounts.find((a) => a.provider === "google")?.createdAt ?? u.createdAt, consents: u.consents });
  });
}

/** PATCH /api/account — { emailReminders: boolean } (New endpoint: the "Email me reminders" switch). */
export async function PATCH(req: Request) {
  return withUser(async (db, userId) => {
    const body = await readJson(req);
    if (typeof body?.emailReminders !== "boolean") return json({ error: "emailReminders must be true or false" }, 400);
    const on = body.emailReminders;
    await db.user.update({ where: { id: userId }, data: { emailReminders: on } });
    await db.consentRecord.upsert({
      where: { userId_type: { userId, type: "email" } },
      create: { userId, type: "email", status: on ? "granted" : "revoked", revokedAt: on ? null : new Date() },
      update: on ? { status: "granted", grantedAt: new Date(), revokedAt: null } : { status: "revoked", revokedAt: new Date() },
    });
    return json({ emailReminders: on });
  });
}

/** DELETE /api/account — removes every row, revokes Google access, ends the session (D1). */
export async function DELETE() {
  return withUser(async (db, userId) => {
    const r = await deleteAccount(db, userId, revokeGoogleToken);
    await signOut({ redirect: false });
    return json({ deleted: true, googleRevoked: r.revoked });
  });
}
