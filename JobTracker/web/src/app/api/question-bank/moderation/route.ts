import type { PrismaClient } from "@/generated/prisma/client";
import { json, readJson, withUser } from "@/server/http";
import { questionBankModeratorEmails } from "@/server/config";

async function requireModerator(db: PrismaClient, userId: string): Promise<boolean> {
  const allowed = questionBankModeratorEmails();
  if (!allowed.length) return false;
  const user = await db.user.findUnique({ where: { id: userId }, select: { email: true } });
  return Boolean(user?.email && allowed.includes(user.email.toLowerCase()));
}

export async function GET() {
  return withUser(async (db, userId) => {
    if (!(await requireModerator(db, userId))) return json({ error: "Moderator access required." }, 403);
    const questions = await db.interviewQuestionContribution.findMany({
      where: { status: "pending" },
      select: { id: true, question: true, category: true, difficulty: true, flaggedForReview: true, submittedAt: true },
      orderBy: { submittedAt: "asc" },
      take: 100,
    });
    return json({ questions     });
  });
}

export async function POST(req: Request) {
  return withUser(async (db, userId) => {
    if (!(await requireModerator(db, userId))) return json({ error: "Moderator access required." }, 403);
    const body = await readJson(req);
    const id = typeof body?.id === "string" ? body.id.trim() : "";
    const action = body?.action;
    if (!id || id.length > 64 || !["approve", "reject", "remove"].includes(String(action))) {
      return json({ error: "Provide a valid contribution ID and moderation action." }, 400);
    }

    const allowedStatuses = action === "remove" ? ["pending", "approved"] : ["pending"];
    const update = await db.interviewQuestionContribution.updateMany({
      where: { id, status: { in: allowedStatuses } },
      data: {
        status: action === "approve" ? "approved" : action === "reject" ? "rejected" : "removed",
        moderatedAt: new Date(),
        moderatedBy: userId,
      },
    });
    if (!update.count) return json({ error: "Contribution not found or already moderated." }, 404);
    return json({ status: action });
  }, req);
}
