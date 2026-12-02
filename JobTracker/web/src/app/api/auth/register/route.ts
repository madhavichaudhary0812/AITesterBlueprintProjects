import { createHash } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { features } from "@/server/config";
import { hashPassword } from "@/server/password";
import { json, isSameOrigin, readJson } from "@/server/http";
import { prisma } from "@/server/db";
import { rateLimit } from "@/server/rate-limit";
import { passwordPolicyError } from "@/lib/password-policy";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const hash = (value: string) => createHash("sha256").update(value).digest("hex");

export async function POST(req: Request) {
  if (!features.auth) return json({ error: "Account registration is not configured." }, 503);
  if (!isSameOrigin(req)) return json({ error: "This request is not allowed." }, 403);
  const body = await readJson(req);
  if (!body) return json({ error: "A JSON request body is required." }, 400);

  const firstName = typeof body.firstName === "string" ? body.firstName.trim() : "";
  const lastName = typeof body.lastName === "string" ? body.lastName.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!firstName || firstName.length > 80) return json({ error: "Enter a first name up to 80 characters." }, 400);
  if (!lastName || lastName.length > 80) return json({ error: "Enter a last name up to 80 characters." }, 400);
  if (!emailPattern.test(email) || email.length > 254) return json({ error: "Enter a valid email address." }, 400);
  const passwordError = passwordPolicyError(password);
  if (passwordError) return json({ error: passwordError }, 400);

  const db = prisma();
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const [emailWait, ipWait] = await Promise.all([
    rateLimit(db, `register-email:${hash(email)}`, 3, 60 * 60_000),
    rateLimit(db, `register-ip:${hash(ip)}`, 10, 60 * 60_000),
  ]);
  if (emailWait || ipWait) return json({ error: "Too many registration attempts. Try again later." }, 429);

  const existing = await db.user.findUnique({ where: { email }, select: { id: true } });
  if (existing) return json({ created: false, accepted: true }, 202);

  try {
    await db.user.create({
      data: {
        firstName,
        lastName,
        name: `${firstName} ${lastName}`,
        email,
        passwordHash: await hashPassword(password),
      },
    });
    return json({ created: true, accepted: true }, 202);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return json({ created: false, accepted: true }, 202);
    }
    throw error;
  }
}
