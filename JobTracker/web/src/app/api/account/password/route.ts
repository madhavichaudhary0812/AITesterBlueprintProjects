import { passwordPolicyError } from "@/lib/password-policy";
import { json, readJson, withUser } from "@/server/http";
import { hashPassword, verifyPassword } from "@/server/password";

export async function PATCH(req: Request) {
  return withUser(async (db, userId) => {
    const body = await readJson(req);
    if (!body) return json({ error: "A JSON request body is required." }, 400);
    const currentPassword = typeof body.currentPassword === "string" ? body.currentPassword : "";
    const password = typeof body.password === "string" ? body.password : "";
    const confirmation = typeof body.confirmation === "string" ? body.confirmation : "";
    const policyError = passwordPolicyError(password);
    if (policyError) return json({ error: policyError }, 400);
    if (password !== confirmation) return json({ error: "Passwords do not match." }, 400);

    const user = await db.user.findUnique({ where: { id: userId }, select: { passwordHash: true } });
    if (!user) return json({ error: "Sign in required." }, 401);
    if (user.passwordHash && !(await verifyPassword(currentPassword, user.passwordHash))) {
      return json({ error: "Current password is incorrect." }, 400);
    }
    await db.user.update({ where: { id: userId }, data: { passwordHash: await hashPassword(password) } });
    await db.passwordResetToken.deleteMany({ where: { userId } });
    return json({ updated: true });
  }, req);
}
