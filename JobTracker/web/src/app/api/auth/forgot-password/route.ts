import { createHash, randomBytes } from "node:crypto";
import { features } from "@/server/config";
import { isSameOrigin, json, readJson } from "@/server/http";
import { prisma } from "@/server/db";
import { rateLimit } from "@/server/rate-limit";
import { sendPasswordResetEmail } from "@/server/mail";

const responseMessage = "If a verified account matches that email, password reset instructions are on the way.";
const hash = (value: string) => createHash("sha256").update(value).digest("hex");
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: Request) {
  if (!features.auth) return json({ error: "Password reset is not configured." }, 503);
  if (!isSameOrigin(req)) return json({ error: "This request is not allowed." }, 403);
  const body = await readJson(req);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!emailPattern.test(email) || email.length > 254) return json({ error: "Enter a valid email address." }, 400);

  const db = prisma();
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const [emailWait, ipWait] = await Promise.all([
    rateLimit(db, `password-reset-email:${hash(email)}`, 3, 60 * 60_000),
    rateLimit(db, `password-reset-ip:${hash(ip)}`, 10, 60 * 60_000),
  ]);
  if (emailWait || ipWait) return json({ message: responseMessage });

  const user = await db.user.findUnique({
    where: { email },
    select: { id: true, email: true, emailVerified: true },
  });
  if (user?.email && user.emailVerified) {
    const token = randomBytes(32).toString("base64url");
    const tokenHash = hash(token);
    await db.passwordResetToken.deleteMany({ where: { userId: user.id } });
    await db.passwordResetToken.create({
      data: { tokenHash, userId: user.id, expiresAt: new Date(Date.now() + 60 * 60_000) },
    });
    const resetUrl = new URL("/reset-password", req.url);
    resetUrl.searchParams.set("token", token);
    try {
      await sendPasswordResetEmail(user.email, resetUrl.toString());
    } catch (error) {
      await db.passwordResetToken.deleteMany({ where: { tokenHash } });
      console.error("Password reset email delivery failed", error);
    }
  }
  return json({ message: responseMessage });
}
