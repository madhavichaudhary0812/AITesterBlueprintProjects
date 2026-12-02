# Job Tracker AI Integration — Approved Limited Scope

## Decision

The owner approved a limited Cloudflare Workers AI integration for Resume & JD Studio Phases 1–3. Keep the existing manual prompt-copy/paste workflow as a fallback. This approval does **not** include resume rewriting, PDF/DOCX export, other AI providers, BYOK, OAuth, or MCP model access.

The selected model is Cloudflare-hosted `@cf/meta/llama-3.3-70b-instruct-fp8-fast`. It is called only by the authenticated server route after the user confirms each request. The browser never receives Cloudflare credentials.

## Verified Cloudflare terms and limits

- Cloudflare's current pricing documentation says Workers AI includes 10,000 Neurons/day at no charge on Workers Free. Requests fail after this allocation is exhausted on Workers Free. Workers Paid bills usage above the free allocation at the published rate. The daily limit resets at 00:00 UTC. [Workers AI pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/)
- The app additionally limits requests to **three per signed-in user and ten total per UTC day** (reset at 00:00 UTC), and caps each field at 20,000 characters, total input at 40,000 characters, and output at 1,200 tokens. These request limits are abuse controls, not an exact neuron budget or guarantee of zero cost.
- Cloudflare says standard inference inputs and outputs are not retained after processing and are not used to train AI models, subject to stated exceptions. Operational metadata may be retained. [Workers AI data usage](https://developers.cloudflare.com/workers-ai/platform/data-usage/)
- The documented REST API uses the Cloudflare account ID and bearer API token. A custom token needs the Workers AI Read and Edit permissions; the dashboard can generate a Workers AI API token. Keep both values server-side. [Workers AI REST API setup](https://developers.cloudflare.com/workers-ai/get-started/rest-api/)
- The selected model's current documentation lists it as Cloudflare-hosted and describes its model input and output parameters. [Llama 3.3 70B FP8 Fast](https://developers.cloudflare.com/workers-ai/models/llama-3.3-70b-instruct-fp8-fast/)

**Zero-cost condition:** use a Cloudflare Workers Free account/plan and do not enable or upgrade to paid billing if zero spend is required. The application cannot detect the account's Cloudflare billing tier. The provider's free quota is the final usage guard; model cost, availability, plan terms, and quota may change.

## Approved behavior and guardrails

1. Manual mode remains available and does not send content from the app.
2. Cloudflare AI is available only when sign-in and the server-side account ID/token are configured.
3. Before each request, the user confirms the phase and the exact categories of content to be sent.
4. The server builds the prompt from validated inputs and sends only the phase-relevant data: resume only for Phase 1; resume plus Phase 1 review for Phase 2; resume, JD, Phase 1 review, and Phase 2 answers for Phase 3. JD URLs are never fetched.
5. The app does not log or persist source text or generated responses. It reuses the existing `RateLimit` table for usage counters only.
6. Results are marked as AI-generated and must be checked for accuracy. Provider errors, missing configuration, or exhausted limits leave the manual workflow usable.
7. Phase 4 resume rewriting, final file export, and other AI features remain excluded.

## Other options considered

| Option | Cost and experience | Decision |
|---|---|---|
| Manual prompt copy/paste | No app API spend; user selects a provider and controls whether to share content | Keep as fallback |
| Cloudflare Workers AI | Limited free allocation; simple server-side REST API; content-use commitments documented by Cloudflare; account owner must keep the account on Workers Free for zero spend | **Approved for the bounded Resume Studio flow** |
| Gemini API free tier | Limited quotas, availability and data terms differ from paid tiers and can change | Not selected |
| OpenAI or Anthropic API | API billing is separate from consumer subscriptions; not a guaranteed free option | Not selected |
| n8n Cloud | Trial then paid subscription; it orchestrates services but does not itself provide a free model | Not selected |
| n8n Community Edition | Software is free to self-host, but hosting and model/API access may still cost money and require maintenance | Not selected |
| User API key in browser or server | User may pay provider; key exposure or secret custody, tenant isolation, quotas, deletion, and provider terms require a separate threat review | Not approved |
| Provider OAuth or MCP | Does not itself grant model API entitlements or remove provider billing; requirements vary by provider and client | Not approved |

OpenAI and Anthropic document that consumer plans and API billing are separate: [OpenAI billing guidance](https://help.openai.com/en/articles/9039756-managing-billing-for-chatgpt-and-the-api-platform), [Anthropic billing guidance](https://support.claude.com/en/articles/9876003-why-is-claude-api-usage-billed-separately-from-my-paid-claude-plan). Gemini publishes free and paid tiers with different quotas and terms: [Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing). MCP authorization protects server access but does not convert a consumer subscription into API access: [MCP authorization specification](https://modelcontextprotocol.io/specification/2025-03-26/basic/authorization).

## Deployment checklist

- Create a Cloudflare Workers AI API token with the required Workers AI permissions and copy the Account ID.
- Set `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` as server-side environment variables in the deployment platform; never prefix the token with `NEXT_PUBLIC_`.
- Keep sign-in configured; the AI route requires an authenticated user and the database-backed counters.
- Keep Cloudflare on Workers Free if zero spend is required. Monitor Neuron usage in the Cloudflare dashboard and review current terms before enabling the integration.
- Never send real resume data in automated tests; mock the internal route and provider response.
