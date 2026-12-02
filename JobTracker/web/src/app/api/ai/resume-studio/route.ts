import { json, readJson, rateLimit, withUser } from "@/server/http";
import { features } from "@/server/config";
import { buildResumeStudioPrompt, type ResumeStudioPhase } from "@/lib/resumeStudio";

export const dynamic = "force-dynamic";

const DAY_MS = 24 * 60 * 60 * 1000;
const USER_DAILY_LIMIT = 3;
const GLOBAL_DAILY_LIMIT = 10;
const MAX_FIELD_LENGTH = 20_000;
const MAX_TOTAL_LENGTH = 40_000;
const MAX_REQUEST_BYTES = 160_000;
const MAX_RESPONSE_CHARS = 20_000;
const MAX_OUTPUT_TOKENS = 1_200;
const MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";

interface ResumeStudioRequest {
  phase: ResumeStudioPhase;
  resume: string;
  jobDescription: string;
  jobUrl: string;
  phaseOneReview: string;
  missingFactAnswers: string;
}

function validateRequest(body: Record<string, unknown> | null): ResumeStudioRequest | string {
  const phase = body?.phase;
  if (!body || (phase !== 1 && phase !== 2 && phase !== 3)) {
    return "Choose a valid Resume Studio phase.";
  }

  const fields = ["resume", "jobDescription", "jobUrl", "phaseOneReview", "missingFactAnswers"] as const;
  const values: Record<(typeof fields)[number], string> = {
    resume: "",
    jobDescription: "",
    jobUrl: "",
    phaseOneReview: "",
    missingFactAnswers: "",
  };
  for (const field of fields) {
    const value = body[field];
    if (value !== undefined && typeof value !== "string") return "Resume Studio input must be text.";
    values[field] = typeof value === "string" ? value : "";
    if (values[field].length > MAX_FIELD_LENGTH) return "Each Resume Studio field must be 20,000 characters or fewer.";
  }

  if (fields.reduce((length, field) => length + values[field].length, 0) > MAX_TOTAL_LENGTH) {
    return "Resume Studio input is too long. Reduce the text and try again.";
  }

  try {
    buildResumeStudioPrompt(phase, values);
  } catch (error) {
    return error instanceof Error ? error.message : "The Resume Studio inputs are incomplete.";
  }

  return { phase, ...values };
}

export async function POST(request: Request) {
  if (!features.ai) return json({ error: "Cloudflare AI is not configured on this server." }, 503);
  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BYTES) {
    return json({ error: "Resume Studio request is too large." }, 413);
  }

  return withUser(async (db, userId) => {
    const validated = validateRequest(await readJson(request));
    if (typeof validated === "string") return json({ error: validated }, 400);

    const userWait = await rateLimit(db, `resume-ai:${userId}`, USER_DAILY_LIMIT, DAY_MS);
    if (userWait) {
      return json({ error: "Your daily Cloudflare AI limit has been reached. Try again after the daily reset.", retryAfter: userWait }, 429, { "Retry-After": String(userWait) });
    }

    const globalWait = await rateLimit(db, "resume-ai:global", GLOBAL_DAILY_LIMIT, DAY_MS);
    if (globalWait) {
      return json({ error: "The app's daily Cloudflare AI limit has been reached. Try the manual prompt workflow after the daily reset.", retryAfter: globalWait }, 429, { "Retry-After": String(globalWait) });
    }

    const prompt = buildResumeStudioPrompt(validated.phase, validated);
    let providerResponse: Response;
    try {
      providerResponse = await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/ai/run/${MODEL}`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            messages: [{ role: "user", content: prompt }],
            max_tokens: MAX_OUTPUT_TOKENS,
          }),
          signal: AbortSignal.timeout(30_000),
          redirect: "error",
        },
      );
    } catch {
      return json({ error: "Cloudflare AI is temporarily unavailable. Try the manual prompt workflow." }, 502);
    }

    if (providerResponse.status === 429) {
      return json({ error: "Cloudflare AI reached a usage limit. Try again after the daily reset or use the manual prompt workflow." }, 429);
    }

    if (!providerResponse.ok) {
      return json({ error: "Cloudflare AI could not complete this request. Try the manual prompt workflow." }, 502);
    }

    let providerBody: unknown;
    try {
      providerBody = await providerResponse.json();
    } catch {
      return json({ error: "Cloudflare AI returned an unreadable response. Try the manual prompt workflow." }, 502);
    }

    if (
      typeof providerBody !== "object"
      || providerBody === null
      || !("success" in providerBody)
      || providerBody.success !== true
      || !("result" in providerBody)
      || typeof providerBody.result !== "object"
      || providerBody.result === null
      || !("response" in providerBody.result)
      || typeof providerBody.result.response !== "string"
      || !providerBody.result.response.trim()
      || providerBody.result.response.length > MAX_RESPONSE_CHARS
    ) {
      return json({ error: "Cloudflare AI could not complete this request. Try the manual prompt workflow." }, 502);
    }

    return json({ response: providerBody.result.response.trim() });
  }, request);
}
