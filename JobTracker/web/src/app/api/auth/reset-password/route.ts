import { createHash } from "node:crypto";
import { passwordPolicyError } from "@/lib/password-policy";
import { features } from "@/server/config";
import { isSameOrigin, json, readJson } from "@/server/http";
import { hashPassword } from "@/server/password";
import { prisma } from "@/server/db";

const hash = (value: string) => createHash("sha256").update(value).digest("hex");
const tokenPattern = /^[A-Za-z0-9_-]{20,128}$/;

export async function POST(req: Request) {
  if (!features.auth) return json({ error: "Password reset is not configured." }, 503);
  if (!isSameOrigin(req)) return json({ error: "This request is not allowed." }, 403);
  const body = await readJson(req);
  if (!body) return json({ error: "A JSON request body is required." }, 400);
  const token = typeof body.token === "string" ? body.token : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!tokenPattern.test(token)) return json({ error: "This reset link is invalid or expired." }, 410);
  const passwordError = passwordPolicyError(password);
  if (passwordError) return json({ error: passwordError }, 400);

  const db = prisma();
  const tokenHash = hash(token);
  const reset = await db.passwordResetToken.findUnique({ where: { tokenHash } });
  if (!reset || reset.expiresAt <= new Date()) {
    if (reset) await db.passwordResetToken.deleteMany({ where: { tokenHash } });
    return json({ error: "This reset link is invalid or expired. Request a new one." }, 410);
  }

  const passwordHash = await hashPassword(password);
  const now = new Date();
  const completed = await db.$transaction(async (tx) => {
    const consumed = await tx.passwordResetToken.deleteMany({
      where: { tokenHash, expiresAt: { gt: now } },
    });
    if (consumed.count !== 1) return false;
    await tx.user.update({ where: { id: reset.userId }, data: { passwordHash } });
    await tx.passwordResetToken.deleteMany({ where: { userId: reset.userId } });
    return true;
  });
  if (!completed) return json({ error: "This reset link is invalid or expired. Request a new one." }, 410);
  return json({ reset: true });
}
