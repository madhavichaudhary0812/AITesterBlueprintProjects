import { describe, expect, it } from "vitest";
import { normalizeQuestion, validateContribution } from "@/server/questionBank";
import { INTERVIEW_QUESTION_SAMPLES } from "@/lib/questionSamples";

const valid = {
  question: "How would you test a resilient payment retry flow?",
  category: "Technical",
  difficulty: "Medium",
  consent: true,
};

describe("question bank contribution validation", () => {
  it("accepts a valid, explicitly consented question and detects normalized duplicates", () => {
    const first = validateContribution(valid);
    const second = validateContribution({ ...valid, question: "  HOW would you test a resilient payment retry flow? " });
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(true);
    if (first.ok && second.ok) expect(first.normalizedHash).toBe(second.normalizedHash);
  });

  it("rejects missing consent, short questions, invalid categories, and invalid difficulty", () => {
    expect(validateContribution({ ...valid, consent: false })).toMatchObject({ ok: false });
    expect(validateContribution({ ...valid, question: "Too short" })).toMatchObject({ ok: false, error: "Question must contain at least 12 characters." });
    expect(validateContribution({ ...valid, category: "Private" })).toMatchObject({ ok: false });
    expect(validateContribution({ ...valid, difficulty: "Extreme" })).toMatchObject({ ok: false });
  });

  it("enforces the 1,500-character ceiling and flags likely identifying content for moderation", () => {
    expect(validateContribution({ ...valid, question: "q".repeat(1501) })).toMatchObject({ ok: false, error: "Question must be 1,500 characters or fewer." });
    expect(validateContribution({ ...valid, question: "How should I contact name@example.com about a test?" })).toMatchObject({ ok: true, flaggedForReview: true });
  });

  it("normalizes Unicode compatibility forms and whitespace consistently", () => {
    expect(normalizeQuestion(" ＡPI   test? ")).toBe(normalizeQuestion("API test"));
  });

  it("provides sample interview questions by category and keeps programs separate", () => {
    const categories = new Set(INTERVIEW_QUESTION_SAMPLES.map((item) => item.category));
    expect(categories).toEqual(new Set(["Technical", "Java", "HR", "Programming/Coding"]));
    expect(INTERVIEW_QUESTION_SAMPLES.every((item) => item.question.trim().length > 0)).toBe(true);
    expect(validateContribution({ ...valid, category: "Java" })).toMatchObject({ ok: true, category: "Java" });
  });
});
