import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { features } from "@/server/config";
import { prisma } from "@/server/db";

const invalidLink = (status: number, message: string) =>
  new Response(message, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });

function isUniqueConstraintError(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}

const readChange = async (token: string) => {
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const db = prisma();
  const change = await db.emailChangeToken.findUnique({ where: { tokenHash } });
  if (!change || change.expiresAt <= new Date()) {
    if (change) await db.emailChangeToken.deleteMany({ where: { tokenHash } });
    return { db, tokenHash, change: null };
  }
  return { db, tokenHash, change };
};

function validToken(token: string | null): token is string {
  return token !== null && /^[A-Za-z0-9_-]{20,128}$/.test(token);
}

/** GET /api/account/verify-email — displays an explicit confirmation; mail scanners cannot apply it. */
export async function GET(req: Request) {
  if (!features.auth) return invalidLink(503, "Email sign-in is not configured.");
  const token = new URL(req.url).searchParams.get("token");
  if (!validToken(token)) return invalidLink(400, "This confirmation link is invalid.");
  const { change } = await readChange(token);
  if (!change) return invalidLink(410, "This confirmation link is invalid or has expired. Request a new one from Settings.");

  return new Response(
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Confirm email change</title><body><main><h1>Confirm email change</h1><p>Press the button below to update the sign-in email on your Job Tracker account.</p><form method="post" action="/api/account/verify-email"><input type="hidden" name="token" value="${token}"><button type="submit">Confirm email change</button></form></main></body></html>`,
    {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer",
      },
    },
  );
}

/** POST /api/account/verify-email — confirms a requested sign-in email change. */
export async function POST(req: Request) {
  if (!features.auth) return invalidLink(503, "Email sign-in is not configured.");
  let token: string | null;
  try {
    token = (await req.formData()).get("token")?.toString() ?? null;
  } catch {
    return invalidLink(400, "This confirmation request is invalid.");
  }
  if (!validToken(token)) return invalidLink(400, "This confirmation link is invalid.");
  const { db, tokenHash, change } = await readChange(token);
  if (!change) return invalidLink(410, "This confirmation link is invalid or has expired. Request a new one from Settings.");

  const user = await db.user.findUnique({ where: { id: change.userId }, select: { email: true } });
  if (!user) {
    await db.emailChangeToken.deleteMany({ where: { tokenHash } });
    return invalidLink(410, "This account no longer exists.");
  }
  const identifiers = [user.email, change.email].filter((email): email is string => Boolean(email));

  try {
    await db.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: change.userId },
        data: { email: change.email, emailVerified: new Date() },
      });
      await tx.emailChangeToken.deleteMany({ where: { userId: change.userId } });
      await tx.verificationToken.deleteMany({ where: { identifier: { in: identifiers } } });
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      await db.emailChangeToken.deleteMany({ where: { tokenHash } });
      return invalidLink(409, "That email address is already associated with another account.");
    }
    throw error;
  }

  const response = NextResponse.redirect(new URL("/settings", req.url), 303);
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
