import { createHash } from "node:crypto";
import { INTERVIEW_QUESTION_CATEGORIES, type InterviewQuestionCategory, type InterviewQuestionDifficulty } from "@/lib/types";

const DIFFICULTIES: InterviewQuestionDifficulty[] = ["Easy", "Medium", "Hard"];
const MAX_QUESTION_LENGTH = 1500;

export type ContributionValidation =
  | { ok: true; question: string; category: InterviewQuestionCategory; difficulty?: InterviewQuestionDifficulty; normalizedHash: string; flaggedForReview: boolean }
  | { ok: false; error: string };

export function normalizeQuestion(question: string): string {
  return question
    .normalize("NFKC")
    .toLocaleLowerCase("en-US")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

export function validateContribution(body: Record<string, unknown> | null): ContributionValidation {
  if (!body || body.consent !== true) return { ok: false, error: "Confirm the anonymous sharing rules before submitting." };

  const question = typeof body.question === "string"
    ? body.question.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim()
    : "";
  if (question.length < 12) return { ok: false, error: "Question must contain at least 12 characters." };
  if (question.length > MAX_QUESTION_LENGTH) return { ok: false, error: "Question must be 1,500 characters or fewer." };

  const category = body.category;
  if (typeof category !== "string" || !INTERVIEW_QUESTION_CATEGORIES.includes(category as InterviewQuestionCategory)) {
    return { ok: false, error: "Choose a valid interview question category." };
  }

  const difficulty = body.difficulty === "" || body.difficulty === undefined
    ? undefined
    : typeof body.difficulty === "string" && DIFFICULTIES.includes(body.difficulty as InterviewQuestionDifficulty)
      ? body.difficulty as InterviewQuestionDifficulty
      : null;
  if (difficulty === null) return { ok: false, error: "Choose a valid difficulty level." };

  const normalized = normalizeQuestion(question);
  if (!normalized) return { ok: false, error: "Question is empty after normalization." };
  const flaggedForReview = /[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/.test(question)
    || /(?:\+?\d[\s().-]*){10,15}/.test(question)
    || /https?:\/\/\S+/i.test(question);

  return {
    ok: true,
    question,
    category: category as InterviewQuestionCategory,
    difficulty: difficulty ?? undefined,
    normalizedHash: createHash("sha256").update(normalized).digest("hex"),
    flaggedForReview,
  };
}

export function isUniqueConflict(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}
