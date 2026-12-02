import { createHash, randomBytes } from "node:crypto";
import { signOut } from "@/auth";
import { features } from "@/server/config";
import { json, readJson, withUser } from "@/server/http";
import { sendEmailChangeVerification } from "@/server/mail";
import { deleteAccount, revokeGoogleToken } from "@/server/services";

/** GET /api/account — who is signed in, for the account card and Connected access. 401 when signed out. */
export async function GET() {
  return withUser(async (db, userId) => {
    const u = await db.user.findUnique({
      where: { id: userId },
      select: {
        email: true,
        name: true,
        firstName: true,
        lastName: true,
        currentCompany: true,
        image: true,
        emailReminders: true,
        createdAt: true,
        consents: true,
        emailChangeTokens: {
          where: { expiresAt: { gt: new Date() } },
          select: { email: true },
          orderBy: { createdAt: "desc" },
          take: 1,
        },
      },
    });
    if (!u) return json({ error: "Sign in required" }, 401);
    const pendingEmail = u.emailChangeTokens[0]?.email ?? null;
    return json({
      id: userId,
      email: u.email,
      name: u.name,
      firstName: u.firstName,
      lastName: u.lastName,
      currentCompany: u.currentCompany,
      pendingEmail,
      image: u.image,
      emailReminders: u.emailReminders,
      emailAvailable: features.email,
      memberSince: u.createdAt,
      consents: u.consents,
    });
  });
}

/** PATCH /api/account — updates reminder consent or the signed-in user's profile. */
export async function PATCH(req: Request) {
  return withUser(async (db, userId) => {
    const body = await readJson(req);
    if (!body) return json({ error: "A JSON request body is required" }, 400);

    const hasProfile = ["firstName", "lastName", "email", "currentCompany"].some((key) => key in body);
    const hasReminder = "emailReminders" in body;
    if (hasProfile === hasReminder) return json({ error: "Update either profile details or email reminders" }, 400);

    if (hasReminder) {
      if (typeof body.emailReminders !== "boolean") return json({ error: "emailReminders must be true or false" }, 400);
      const on = body.emailReminders;
      await db.user.update({ where: { id: userId }, data: { emailReminders: on } });
      await db.consentRecord.upsert({
        where: { userId_type: { userId, type: "email" } },
        create: { userId, type: "email", status: on ? "granted" : "revoked", revokedAt: on ? null : new Date() },
        update: on ? { status: "granted", grantedAt: new Date(), revokedAt: null } : { status: "revoked", revokedAt: new Date() },
      });
      return json({ emailReminders: on });
    }

    if (
      typeof body.firstName !== "string" ||
      typeof body.lastName !== "string" ||
      typeof body.email !== "string" ||
      (body.currentCompany !== undefined && typeof body.currentCompany !== "string")
    ) {
      return json({ error: "First name, last name, and email are required; current company must be text" }, 400);
    }
    const firstName = body.firstName.trim();
    const lastName = body.lastName.trim();
    const currentCompany = typeof body.currentCompany === "string" ? body.currentCompany.trim() : "";
    const email = body.email.trim().toLowerCase();
    if (!firstName || firstName.length > 80) return json({ error: "First name must be between 1 and 80 characters" }, 400);
    if (!lastName || lastName.length > 80) return json({ error: "Last name must be between 1 and 80 characters" }, 400);
    if (currentCompany.length > 120) return json({ error: "Current company must be 120 characters or fewer" }, 400);
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "Enter a valid email address" }, 400);

    const user = await db.user.findUnique({ where: { id: userId }, select: { email: true } });
    if (!user) return json({ error: "Sign in required" }, 401);
    const emailChanged = email !== (user.email?.toLowerCase() ?? "");
    let pendingEmail: string | null = null;

    if (emailChanged) {
      const existing = await db.user.findUnique({ where: { email }, select: { id: true } });
      if (existing && existing.id !== userId) return json({ error: "That email is already used by another account" }, 409);

      const token = randomBytes(32).toString("base64url");
      const tokenHash = createHash("sha256").update(token).digest("hex");
      await db.emailChangeToken.deleteMany({ where: { userId } });
      await db.emailChangeToken.create({
        data: { tokenHash, userId, email, expiresAt: new Date(Date.now() + 60 * 60 * 1000) },
      });
      const verificationUrl = new URL("/api/account/verify-email", req.url);
      verificationUrl.searchParams.set("token", token);
      try {
        await sendEmailChangeVerification(email, verificationUrl.toString());
      } catch {
        await db.emailChangeToken.deleteMany({ where: { tokenHash } });
        return json({ error: "We couldn’t send the confirmation email. Your profile was not saved." }, 503);
      }
      pendingEmail = email;
    } else {
      await db.emailChangeToken.deleteMany({ where: { userId } });
    }

    const updated = await db.user.update({
      where: { id: userId },
      data: { firstName, lastName, currentCompany: currentCompany || null, name: `${firstName} ${lastName}` },
      select: { email: true },
    });
    return json({ firstName, lastName, currentCompany: currentCompany || null, email: updated.email, pendingEmail });
  }, req);
}

/** DELETE /api/account — removes every row, revokes Google access, ends the session (D1). */
export async function DELETE(req: Request) {
  return withUser(async (db, userId) => {
    const r = await deleteAccount(db, userId, revokeGoogleToken);
    await signOut({ redirect: false });
    return json({ deleted: true, googleRevoked: r.revoked });
  }, req);
}
