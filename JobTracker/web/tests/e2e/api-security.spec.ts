import { expect, test } from "@playwright/test";

test.use({ serviceWorkers: "block" });

test("shared question-bank API returns approved public fields only", async ({ request }) => {
  const response = await request.get("/api/question-bank");
  expect(response.status()).toBe(200);
  const body = (await response.json()) as { available: boolean; questions: Record<string, unknown>[] };
  expect(typeof body.available).toBe("boolean");
  expect(Array.isArray(body.questions)).toBe(true);
  for (const question of body.questions) {
    expect(Object.keys(question).sort()).toEqual(["category", "difficulty", "id", "question", "submittedAt"]);
    expect(question).not.toHaveProperty("submittedById");
    expect(question).not.toHaveProperty("answer");
    expect(question).not.toHaveProperty("flaggedForReview");
  }
});

test("question submissions and moderation fail closed without an authenticated session", async ({ request }) => {
  const contribution = await request.post("/api/question-bank", {
    data: {
      question: "How do you test safe retries?",
      category: "Technical",
      difficulty: "Medium",
      consent: true,
    },
  });
  expect([401, 403, 503]).toContain(contribution.status());

  const queue = await request.get("/api/question-bank/moderation");
  expect([401, 503]).toContain(queue.status());

  const change = await request.post("/api/question-bank/moderation", { data: { id: "unknown", action: "approve" } });
  expect([401, 403, 503]).toContain(change.status());

  const sync = await request.post("/api/sync", { data: { since: null, changes: {}, prefs: null } });
  expect([401, 403, 503]).toContain(sync.status());
});
