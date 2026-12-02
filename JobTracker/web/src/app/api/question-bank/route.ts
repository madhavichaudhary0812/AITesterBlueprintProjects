import { json, readJson, rateLimit, withUser } from "@/server/http";
import { features } from "@/server/config";
import { prisma } from "@/server/db";
import { isUniqueConflict, validateContribution } from "@/server/questionBank";

export const dynamic = "force-dynamic";

/** Approved shared questions are anonymous and contain no interview answers or private notes. */
export async function GET() {
  if (!features.database) return json({ available: false, questions: [] });
  const rows = await prisma().interviewQuestionContribution.findMany({
    where: { status: "approved" },
    select: { id: true, question: true, category: true, difficulty: true, submittedAt: true },
    orderBy: [{ category: "asc" }, { submittedAt: "desc" }],
    take: 200,
  });
  return json({ available: true, questions: rows });
}

/** A contribution requires sign-in and explicit consent; it is never auto-published. */
export async function POST(req: Request) {
  return withUser(async (db, userId) => {
    const body = await readJson(req);
    const validated = validateContribution(body);
    if (!validated.ok) return json({ error: validated.error }, 400);

    const wait = await rateLimit(db, `question-share:${userId}`, 5, 24 * 60 * 60 * 1000);
    if (wait) return json({ error: "Contribution limit reached. Try again later.", retryAfter: wait }, 429, { "Retry-After": String(wait) });

    try {
      await db.interviewQuestionContribution.create({
        data: {
          question: validated.question,
          category: validated.category,
          difficulty: validated.difficulty,
          normalizedHash: validated.normalizedHash,
          flaggedForReview: validated.flaggedForReview,
          submittedById: userId,
        },
      });
      return json({ status: "pending", flaggedForReview: validated.flaggedForReview }, 201);
    } catch (error) {
      if (isUniqueConflict(error)) return json({ error: "This question already exists or is awaiting moderation." }, 409);
      throw error;
    }
  }, req);
}
