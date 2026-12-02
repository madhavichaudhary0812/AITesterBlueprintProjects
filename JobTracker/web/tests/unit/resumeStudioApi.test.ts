import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  withUser: vi.fn(),
  readJson: vi.fn(async (request: Request) => request.json()),
  rateLimit: vi.fn(),
  fetch: vi.fn(),
  aiEnabled: true,
}));

vi.mock("@/server/http", () => ({
  json: (body: unknown, status = 200, headers?: Record<string, string>) =>
    new Response(JSON.stringify(body), { status, headers }),
  readJson: mocks.readJson,
  rateLimit: mocks.rateLimit,
  withUser: mocks.withUser,
}));

vi.mock("@/server/config", () => ({
  features: { get ai() { return mocks.aiEnabled; } },
}));

import { POST } from "@/app/api/ai/resume-studio/route";

function request(body: unknown): Request {
  return new Request("http://localhost/api/ai/resume-studio", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

async function responseBody(response: Response): Promise<Record<string, unknown>> {
  return (await response.json()) as Record<string, unknown>;
}

describe("Resume Studio AI API", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("CLOUDFLARE_ACCOUNT_ID", "account-test");
    vi.stubEnv("CLOUDFLARE_API_TOKEN", "token-test");
    mocks.aiEnabled = true;
    mocks.withUser.mockImplementation(
      async (handler: (db: object, userId: string) => Promise<Response>) =>
        handler({}, "user-1"),
    );
    mocks.rateLimit.mockResolvedValue(0);
    mocks.fetch.mockResolvedValue(new Response(JSON.stringify({
      success: true,
      result: { response: "Resume review result" },
    }), { status: 200 }));
    vi.stubGlobal("fetch", mocks.fetch);
  });

  it("sends a bounded Phase 1 prompt through Cloudflare and returns only the generated text", async () => {
    const response = await POST(request({
      phase: 1,
      resume: "Private resume text",
      jobDescription: "",
      jobUrl: "",
    }));

    expect(response.status).toBe(200);
    expect(await responseBody(response)).toEqual({ response: "Resume review result" });
    expect(mocks.rateLimit).toHaveBeenNthCalledWith(
      1, {}, "resume-ai:user-1", 3, 24 * 60 * 60 * 1000,
    );
    expect(mocks.rateLimit).toHaveBeenNthCalledWith(
      2, {}, "resume-ai:global", 10, 24 * 60 * 60 * 1000,
    );
    expect(mocks.fetch).toHaveBeenCalledWith(
      "https://api.cloudflare.com/client/v4/accounts/account-test/ai/run/@cf/meta/llama-3.3-70b-instruct-fp8-fast",
      expect.objectContaining({
        method: "POST",
        headers: {
          Authorization: "Bearer token-test",
          "Content-Type": "application/json",
        },
        body: expect.stringContaining("Private resume text"),
      }),
    );
    expect(JSON.parse(mocks.fetch.mock.calls[0][1].body as string)).toMatchObject({
      messages: [{ role: "user", content: expect.stringContaining("Private resume text") }],
      max_tokens: 1200,
    });
  });

  it("sends the resume and Phase 1 review, excluding JD content, for Phase 2", async () => {
    const response = await POST(request({
      phase: 2,
      resume: "Resume text",
      phaseOneReview: "Phase 1 review",
      jobDescription: "Unrelated JD text",
      jobUrl: "https://example.test/jobs/role",
    }));

    expect(response.status).toBe(200);
    const providerBody = JSON.parse(mocks.fetch.mock.calls[0][1].body as string) as {
      messages: { content: string }[];
    };
    expect(providerBody.messages[0].content).toContain("Phase 1 review");
    expect(providerBody.messages[0].content).not.toContain("Unrelated JD text");
    expect(providerBody.messages[0].content).not.toContain("example.test/jobs/role");
  });

  it("includes the JD and Phase 2 answers for Phase 3", async () => {
    const response = await POST(request({
      phase: 3,
      resume: "Resume text",
      jobDescription: "JD text",
      jobUrl: "",
      phaseOneReview: "Phase 1 review",
      missingFactAnswers: "Verified Phase 2 answer",
    }));

    expect(response.status).toBe(200);
    const providerBody = JSON.parse(mocks.fetch.mock.calls[0][1].body as string) as {
      messages: { content: string }[];
    };
    expect(providerBody.messages[0].content).toContain("JD text");
    expect(providerBody.messages[0].content).toContain("Phase 1 review");
    expect(providerBody.messages[0].content).toContain("Verified Phase 2 answer");
  });

  it("rejects invalid and oversized inputs without calling the provider", async () => {
    const invalid = await POST(request({ phase: 4, resume: "resume" }));
    expect(invalid.status).toBe(400);

    const oversized = await POST(request({
      phase: 1,
      resume: "r".repeat(20_001),
      jobDescription: "",
      jobUrl: "",
    }));
    expect(oversized.status).toBe(400);
    expect(mocks.fetch).not.toHaveBeenCalled();
    expect(mocks.rateLimit).not.toHaveBeenCalled();
  });

  it("does not call Cloudflare when a daily user limit has been reached", async () => {
    mocks.rateLimit.mockResolvedValueOnce(3600);

    const response = await POST(request({
      phase: 1,
      resume: "Resume text",
      jobDescription: "",
      jobUrl: "",
    }));

    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("3600");
    expect(mocks.fetch).not.toHaveBeenCalled();
  });

  it("does not call Cloudflare when the global daily limit has been reached", async () => {
    mocks.rateLimit.mockResolvedValueOnce(0).mockResolvedValueOnce(3600);

    const response = await POST(request({
      phase: 1,
      resume: "Resume text",
      jobDescription: "",
      jobUrl: "",
    }));

    expect(response.status).toBe(429);
    expect(mocks.rateLimit).toHaveBeenCalledTimes(2);
    expect(mocks.fetch).not.toHaveBeenCalled();
  });

  it("does not expose provider errors or credentials when Cloudflare fails", async () => {
    mocks.fetch.mockResolvedValueOnce(new Response(JSON.stringify({
      success: false,
      errors: [{ message: "private provider detail" }],
    }), { status: 500 }));

    const response = await POST(request({
      phase: 1,
      resume: "Resume text",
      jobDescription: "",
      jobUrl: "",
    }));

    expect(response.status).toBe(502);
    expect(await responseBody(response)).toEqual({ error: "Cloudflare AI could not complete this request. Try the manual prompt workflow." });
  });

  it("rejects provider output beyond the response-size limit", async () => {
    mocks.fetch.mockResolvedValueOnce(new Response(JSON.stringify({
      success: true,
      result: { response: "x".repeat(20_001) },
    }), { status: 200 }));

    const response = await POST(request({
      phase: 1,
      resume: "Resume text",
      jobDescription: "",
      jobUrl: "",
    }));

    expect(response.status).toBe(502);
  });

  it("keeps the integration unavailable until server credentials are configured", async () => {
    mocks.aiEnabled = false;

    const response = await POST(request({
      phase: 1,
      resume: "Resume text",
      jobDescription: "",
      jobUrl: "",
    }));

    expect(response.status).toBe(503);
    expect(mocks.withUser).not.toHaveBeenCalled();
    expect(mocks.fetch).not.toHaveBeenCalled();
  });
});
