# AI Integration Recommendation — Approval Required

## Recommendation

**Keep the Phase 1–3 manual prompt workflow as the only AI-assisted path for now. Defer direct provider integrations and Phase 4 implementation until the owner explicitly approves a separate design.**

This meets the current no-owner-cost constraint: the application makes no model calls, holds no provider keys, and only shares resume/JD content when the user deliberately copies it to a provider they select. The app should clearly warn that external-provider privacy, terms, and billing apply.

## Provider access and billing findings

- **OpenAI:** ChatGPT and API billing are separate. A ChatGPT subscription must not be presented as API access or a promise of free API usage. [OpenAI billing guidance](https://help.openai.com/en/articles/9039756-managing-billing-for-chatgpt-and-the-api-platform)
- **Anthropic:** Claude paid plans and the Claude Console/API are separate products and API usage is billed separately, subject to plan-specific benefits that can change. [Anthropic billing guidance](https://support.claude.com/en/articles/9876003-why-is-claude-api-usage-billed-separately-from-my-paid-claude-plan)
- **Google Gemini:** The Gemini developer API lists a free tier with limited model access and quotas, plus paid tiers. Free-tier terms differ, including content-use terms; availability and limits can change. A free tier is not a guaranteed permanent or universal zero-cost production option. [Gemini API pricing](https://ai.google.dev/gemini-api/docs/pricing)
- **MCP:** MCP authorization describes authorization for clients to access restricted MCP servers. It is not a general bridge that converts a consumer ChatGPT/Claude subscription into model API access. Provider support and entitlements still govern. [MCP authorization specification](https://modelcontextprotocol.io/specification/2025-03-26/basic/authorization)

## Options

| Option | Cost to app owner | User experience | Security/privacy considerations | Recommendation |
|---|---|---|---|---|
| Manual prompt copy/paste and response import | No model/API spend | User chooses any supported external tool; some manual steps | Content leaves only after user action; provider terms and account are user's responsibility | **Use now** |
| User API key (BYOK) sent directly from browser | No app API bill, but user pays provider | More seamless | Exposes key to browser/XSS/extensions/devtools and can be copied; hard to enforce spend limits; providers may prohibit or restrict certain client use | Do not use without provider-supported browser pattern and separate threat review |
| User API key stored by app server/proxy | No app model charge if strictly user-billed | Seamless across app | Operator handles secrets and sensitive resume content; encryption, access controls, redaction, deletion, quotas, abuse prevention, breach response, and provider terms required | Possible future design only; not approved |
| Provider OAuth / account connection | Depends on provider | Potentially seamless | OAuth only helps if the provider offers the required product/API scopes; consumer subscription does not imply API entitlement; token custody and revocation required | Feasibility varies; not a substitute for API access |
| MCP integration | Depends on the connected server/model | Flexible for compatible clients | MCP server authorization secures server access but does not guarantee access to a model subscription/API; separate client, auth, consent, and data-flow design required | Consider only for a defined use case/provider; not a billing workaround |
| Free-tier API | No guaranteed owner cost only while within current terms/quotas | Seamless but quota-limited | Rate/region/model availability may change; data-use terms may differ from paid tier; abuse can trigger costs if billing is enabled | Do not promise as a durable production dependency |

## If a future BYOK design is approved

Before implementation, define a per-user billing model and verify provider terms. Prefer not to store keys if an official authorization flow exists. Otherwise, evaluate encryption at rest with a managed key, short-lived access, strict tenant isolation, log/prompt redaction, explicit consent each time content is sent, deletion/revocation controls, model allowlists, hard request/token limits, abuse protection, and incident-response ownership. Never expose an application-wide provider secret to the browser or silently fall back to the app owner's key.

The design must also assess uploaded resume/JD retention, provider training/data-use settings, regional processing, request/response logging, account deletion, prompt-injection handling, accessibility, quota exhaustion, and service outages. Do not assume OAuth, MCP, or a consumer subscription covers model API billing.

## Approval gate

No direct OAuth, API-key, MCP-model integration, AI-generated resume rewrite, or AI-backed Phase 4 feature should be implemented until the application owner explicitly approves the scope and security/cost design. The implemented manual workflow remains available regardless of that decision.
