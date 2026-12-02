import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const interviewQuestionContribution = {
    create: vi.fn(),
    findMany: vi.fn(),
    updateMany: vi.fn(),
  };
  const user = { findUnique: vi.fn() };
  return {
    database: { interviewQuestionContribution, user },
    create: interviewQuestionContribution.create,
    findMany: interviewQuestionContribution.findMany,
    updateMany: interviewQuestionContribution.updateMany,
    findUser: user.findUnique,
    withUser: vi.fn(),
    readJson: vi.fn(async (request: Request) => request.json()),
    rateLimit: vi.fn(),
    moderatorEmails: vi.fn(() => ["moderator@example.com"]),
  };
});

vi.mock("@/server/http", () => ({
  json: (body: unknown, status = 200, headers?: Record<string, string>) =>
    new Response(JSON.stringify(body), { status, headers }),
  readJson: mocks.readJson,
  rateLimit: mocks.rateLimit,
  withUser: mocks.withUser,
}));

vi.mock("@/server/db", () => ({ prisma: () => mocks.database }));
vi.mock("@/server/config", () => ({
  features: { database: true },
  questionBankModeratorEmails: mocks.moderatorEmails,
}));

import { GET as getSharedQuestions, POST as submitQuestion } from "@/app/api/question-bank/route";
import {
  GET as getModerationQueue,
  POST as moderateQuestion,
} from "@/app/api/question-bank/moderation/route";

const validContribution = {
  question: "How do you test a resilient payment retry flow?",
  category: "Technical",
  difficulty: "Medium",
  consent: true,
};

function postRequest(path: string, body: unknown): Request {
  return new Request(`http://localhost${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function responseBody(response: Response): Promise<Record<string, unknown>> {
  return (await response.json()) as Record<string, unknown>;
}

describe("Question Bank API handlers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.withUser.mockImplementation(
      async (handler: (db: typeof mocks.database, userId: string) => Promise<Response>) =>
        handler(mocks.database, "user-1"),
    );
    mocks.rateLimit.mockResolvedValue(0);
    mocks.create.mockResolvedValue({});
    mocks.findMany.mockResolvedValue([]);
    mocks.findUser.mockResolvedValue({ email: "moderator@example.com" });
    mocks.updateMany.mockResolvedValue({ count: 1 });
    mocks.moderatorEmails.mockReturnValue(["moderator@example.com"]);
  });

  it("returns only approved question fields from the public endpoint", async () => {
    const response = await getSharedQuestions();

    expect(response.status).toBe(200);
    expect(await responseBody(response)).toEqual({ available: true, questions: [] });
    expect(mocks.findMany).toHaveBeenCalledWith({
      where: { status: "approved" },
      select: { id: true, question: true, category: true, difficulty: true, submittedAt: true },
      orderBy: [{ category: "asc" }, { submittedAt: "desc" }],
      take: 200,
    });
  });

  it("requires consent, applies per-user limits, and stores valid contributions as pending", async () => {
    const response = await submitQuestion(postRequest("/api/question-bank", validContribution));

    expect(response.status).toBe(201);
    expect(await responseBody(response)).toEqual({ status: "pending", flaggedForReview: false });
    expect(mocks.rateLimit).toHaveBeenCalledWith(
      mocks.database,
      "question-share:user-1",
      5,
      24 * 60 * 60 * 1000,
    );
    expect(mocks.create).toHaveBeenCalledWith({
      data: {
        question: validContribution.question,
        category: "Technical",
        difficulty: "Medium",
        normalizedHash: expect.any(String),
        flaggedForReview: false,
        submittedById: "user-1",
      },
    });

    const noConsent = await submitQuestion(postRequest("/api/question-bank", { ...validContribution, consent: false }));
    expect(noConsent.status).toBe(400);
    expect(mocks.create).toHaveBeenCalledTimes(1);
  });

  it("returns a retry response when the contribution limit is reached", async () => {
    mocks.rateLimit.mockResolvedValue(3600);

    const response = await submitQuestion(postRequest("/api/question-bank", validContribution));

    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("3600");
    expect(mocks.create).not.toHaveBeenCalled();
  });

  it("returns a conflict when the database rejects a normalized duplicate", async () => {
    mocks.create.mockRejectedValue({ code: "P2002" });

    const response = await submitQuestion(postRequest("/api/question-bank", validContribution));

    expect(response.status).toBe(409);
    expect(await responseBody(response)).toEqual({ error: "This question already exists or is awaiting moderation." });
  });

  it("denies moderation access to non-allowlisted users", async () => {
    mocks.findUser.mockResolvedValue({ email: "member@example.com" });

    const response = await getModerationQueue();

    expect(response.status).toBe(403);
    expect(mocks.findMany).not.toHaveBeenCalled();
  });

  it("lists pending questions with a safe moderator projection", async () => {
    const response = await getModerationQueue();

    expect(response.status).toBe(200);
    expect(mocks.findMany).toHaveBeenCalledWith({
      where: { status: "pending" },
      select: { id: true, question: true, category: true, difficulty: true, flaggedForReview: true, submittedAt: true },
      orderBy: { submittedAt: "asc" },
      take: 100,
    });
  });

  it("allows allowlisted moderators to approve and audits the action", async () => {
    const response = await moderateQuestion(postRequest("/api/question-bank/moderation", {
      id: "contribution-1",
      action: "approve",
    }));

    expect(response.status).toBe(200);
    expect(await responseBody(response)).toEqual({ status: "approve" });
    expect(mocks.updateMany).toHaveBeenCalledWith({
      where: { id: "contribution-1", status: { in: ["pending"] } },
      data: {
        status: "approved",
        moderatedAt: expect.any(Date),
        moderatedBy: "user-1",
      },
    });
  });

  it("rejects malformed moderation actions without changing records", async () => {
    const response = await moderateQuestion(postRequest("/api/question-bank/moderation", {
      id: "contribution-1",
      action: "publish",
    }));

    expect(response.status).toBe(400);
    expect(mocks.updateMany).not.toHaveBeenCalled();
  });
});
