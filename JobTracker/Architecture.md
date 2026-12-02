# Job Tracker Architecture Notes

## Context and boundary

The application remains a local-first Next.js App Router application. Guest tracker data is held in browser IndexedDB via Dexie. Optional signed-in features use Auth.js, Prisma/PostgreSQL, and the existing user-scoped sync API. New Resume Studio inputs stay in the browser. Shared question contributions use a separate server-side data model and do not reuse personal interview records as a public source.

No AI provider SDK, API key, OAuth connector, MCP model integration, or app-owned model request is added in Phases 1–3.

## Passwordless account flow

Auth.js uses its email-link provider with Nodemailer and the configured Gmail SMTP sender. A user enters an email, receives a single-use link that expires after 15 minutes, and is signed in after verifying it. The adapter creates a separate user on first verified sign-in; sync continues to partition every record by that user ID. No password or Google OAuth client is used. Cloud sign-in is enabled only when PostgreSQL, `AUTH_SECRET`, `GMAIL_USER`, and `GMAIL_APP_PASSWORD` are configured. Gmail SMTP is for low-volume beta use and remains subject to Gmail sending limits.

## Component view

```text
Browser
  ├─ Resume & JD Studio
  │    ├─ Local PDF/DOCX/TXT/Markdown text extraction
  │    ├─ Phase 1/2/3 prompt builder
  │    └─ Explicit copy prompt / paste response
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
```

## Data flows and trust boundaries

### Resume & JD Studio

1. The user pastes text or chooses a local document. PDF.js and Mammoth extract text in the browser; TXT/Markdown are read locally.
2. The browser prompt builder uses the provided content to create one of the defined stages from `Prompt_Resume_JD.md`.
3. The user chooses whether to copy the prompt to an external tool. The app does not fetch JD URLs or submit content to any provider.
4. The user pastes an external response into the next stage. Resume/JD input and pasted responses are not persisted by the Studio.

Treat all resume, JD, URL, and pasted response text as untrusted. Prompt instructions must not grant source data the power to override the prompt. External-provider privacy and billing are controlled by that provider and the user's account.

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
- Deployments with a configured database must apply the new Prisma migration before enabling shared submissions.

## Security and operational controls

- Cloud submission and moderation are session-authenticated. Database-not-configured mode must fail safely.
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
- No direct AI/provider connector is implemented. Any future BYOK design needs a separate threat model and owner approval.
- `npm audit --omit=dev` reported seven high-severity upstream advisories in the existing Prisma `effect` dependency and Nodemailer. No safe automatic non-breaking fix was identified; this is an unresolved release risk and was not addressed by changing parser packages.

## Key implementation references

- [Resume prompt builder](web/src/lib/resumeStudio.ts)
- [Question validation](web/src/server/questionBank.ts)
- [Contribution/public API](web/src/app/api/question-bank/route.ts)
- [Moderation API](web/src/app/api/question-bank/moderation/route.ts)
- [Prisma schema](web/prisma/schema.prisma)
- [Question Bank migration](web/prisma/migrations/20261202120000_interview_question_bank/migration.sql)
