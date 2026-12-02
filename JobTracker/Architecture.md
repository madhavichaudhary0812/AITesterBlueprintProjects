# Job Tracker Architecture Notes

## Context and boundary

The application remains a local-first Next.js App Router application. Guest tracker data is held in browser IndexedDB via Dexie. Optional signed-in features use Auth.js, Prisma/PostgreSQL, and the existing user-scoped sync API. New Resume Studio inputs stay in the browser. Shared question contributions use a separate server-side data model and do not reuse personal interview records as a public source.

Resume Studio offers optional Cloudflare Workers AI analysis for Phases 1–3 only. The browser never receives provider credentials. Each request requires a signed-in user and explicit confirmation; the existing manual prompt workflow remains available.

## Passwordless account flow

Auth.js uses its email-link provider with Nodemailer and the configured Gmail SMTP sender. A user enters an email, receives a single-use link that expires after 15 minutes, and is signed in after verifying it. The adapter creates a separate user on first verified sign-in; sync continues to partition every record by that user ID. No password or Google OAuth client is used. Cloud sign-in is enabled only when PostgreSQL, `AUTH_SECRET`, `GMAIL_USER`, and `GMAIL_APP_PASSWORD` are configured. Gmail SMTP is for low-volume beta use and remains subject to Gmail sending limits.

## Component view

```text
Browser
  ├─ Resume & JD Studio
  │    ├─ Local PDF/DOCX/TXT/Markdown text extraction
  │    ├─ Phase 1/2/3 prompt builder
  │    ├─ Explicit copy prompt / paste response (manual fallback)
  │    └─ Per-request Cloudflare consent
  ├─ Interview Tracker
  │    └─ Owner-private interview rounds and question records
  └─ Question Bank UI
       ├─ Owner-private question search (from personal interview data)
       ├─ Approved shared question list
       └─ Explicit contribution consent
             │
             ├─ GET /api/question-bank: approved, field-allowlisted rows
             ├─ POST /api/question-bank: auth, validation, rate limit, duplicate constraint
             └─ /api/question-bank/moderation: auth + moderator email allowlist
                   │
                   └─ Prisma / PostgreSQL: InterviewQuestionContribution
  ├─ POST /api/ai/resume-studio: sign-in, phase validation, input bounds, daily limits
  │    └─ Cloudflare Workers AI REST API (server-side token; Llama 3.3 70B FP8 Fast)
  └─ Prisma / PostgreSQL: existing RateLimit counters only; no AI content records
```

## Data flows and trust boundaries

### Resume & JD Studio

1. The user pastes text or chooses a local document. PDF.js and Mammoth extract text in the browser; TXT/Markdown are read locally.
2. The prompt builder creates a stage from `Prompt_Resume_JD.md`; Phase 1 receives resume text, Phase 2 receives the resume and Phase 1 review, and Phase 3 receives the resume, JD, Phase 1 review, and Phase 2 answers.
3. Manual mode remains local until the user copies a prompt to an external tool; JD URLs are never fetched.
4. For optional in-app analysis, the signed-in user confirms a phase-specific disclosure. The browser sends the relevant fields to `/api/ai/resume-studio`; the authenticated server validates them, applies a three-request per-user and ten-request global daily cap, then calls Cloudflare Workers AI.
5. The server returns only the generated text. It does not write prompts, source text, or responses to logs or the database. The user may paste/use the returned analysis in the next phase; all Studio state remains in browser memory.

Treat all resume, JD, URL, and pasted response text as untrusted. Prompt instructions must not grant source data the power to override the prompt. Cloudflare says it does not train on Workers AI Customer Content and does not retain standard inference input/output after processing, subject to stated exceptions; operational metadata may be retained. Provider terms and billing remain controlled by Cloudflare and the account owner.

### Personal interview records

Question records are nested within the owner's interview data. They follow the existing guest/local and signed-in user-scoped persistence paths. Their answer, feedback, and preparation notes are not copied to the contribution table or returned by public endpoints.

### Shared Question Bank

1. Sharing requires sign-in and explicit affirmative consent.
2. The server validates question/category/difficulty, checks consent, flags likely identifying patterns, applies a per-user submission limit, and stores the contribution with pending status.
3. A normalized hash backed by a unique database constraint detects exact normalized duplicates, including concurrent submissions.
4. Moderation endpoints check the authenticated user's email against `QUESTION_BANK_MODERATOR_EMAILS` on the server.
5. Public GET returns approved records only and uses an explicit response field selection. No submitter identity, answer, notes, or moderation data is returned.
6. Human moderation is mandatory. Email/phone/URL detection is heuristic and cannot guarantee that content is non-confidential.

## Persistence

- **Private interview data:** Existing user-scoped interview sync record, with `questions[]` containing the private per-question fields.
- **Shared bank:** `InterviewQuestionContribution` table added by the `20261202120000_interview_question_bank` migration. It stores a unique normalized hash, question/category/difficulty, moderation status, review flag, internal submitter relation, and moderator audit fields.
- **Public projection:** `id`, `question`, `category`, `difficulty`, `submittedAt`; never expose internal owner or moderation columns.
- **AI request limits:** Reuse the existing `RateLimit` table for user and global fixed-window counters. No `AiRun` table is added; no AI inputs, outputs, or content hashes are stored.
- Deployments with a configured database must apply the new Prisma migration before enabling shared submissions.

## Security and operational controls

- Cloud submission and moderation are session-authenticated. Database-not-configured mode must fail safely.
- AI requests are session-authenticated; Cloudflare API tokens and account IDs remain server-side.
- AI inputs are limited to 20,000 characters per field and 40,000 characters total; generated output is capped at 1,200 tokens. Daily app limits are three per user and ten total.
- Cloudflare's current Workers Free allocation is 10,000 Neurons/day and requests fail after the free allocation is exhausted. Request counts are not an exact neuron budget; keep the Cloudflare account on Workers Free if zero spend is required.
- Never log AI prompts, responses, resumes, job descriptions, or provider credentials. Return generic provider errors and preserve the manual fallback.
- Moderator allowlist is separate from application admin configuration and defaults to no moderators.
- Submission rate limit is five per account per 24 hours.
- Duplicate check is exact normalized text, not semantic similarity.
- Public content must be rendered as text (escaped by React); do not inject HTML from contributions.
- Do not log full resume/JD prompts, contribution question content, answers, or API credentials.
- Account deletion should remove contributions through the defined ownership relation/cascade.
- Migrations and tests must run against isolated non-production databases.

## Degraded modes and known limitations

- Guest mode continues to work without cloud configuration; shared contribution and moderation require the database and authentication.
- A missing moderator allowlist means moderation is disabled; pending submissions must not become public.
- PII pattern checks can miss identifying details and can flag benign text. Reviewers must inspect contributions manually.
- A URL without pasted JD text is only a reference; its content has not been fetched or verified.
- Only the approved server-side Cloudflare integration for Resume Studio Phases 1–3 is implemented. Any other provider, BYOK, OAuth, or MCP design needs separate review and owner approval. Resume rewriting and file export remain out of scope.
- `npm audit --omit=dev` reported seven high-severity upstream advisories in the existing Prisma `effect` dependency and Nodemailer. No safe automatic non-breaking fix was identified; this is an unresolved release risk and was not addressed by changing parser packages.

## Key implementation references

- [Resume prompt builder](web/src/lib/resumeStudio.ts)
- [Resume Studio AI API](web/src/app/api/ai/resume-studio/route.ts)
- [Cloud feature configuration](web/src/server/config.ts)
- [Question validation](web/src/server/questionBank.ts)
- [Contribution/public API](web/src/app/api/question-bank/route.ts)
- [Moderation API](web/src/app/api/question-bank/moderation/route.ts)
- [Prisma schema](web/prisma/schema.prisma)
- [Question Bank migration](web/prisma/migrations/20261202120000_interview_question_bank/migration.sql)
