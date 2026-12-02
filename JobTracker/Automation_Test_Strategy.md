# Job Tracker Automation Test Strategy

## Goals

Protect existing tracker behavior while testing the new Resume Studio, interview-question, shared-bank, and moderation flows across positive, negative, boundary, API, security, and end-to-end scenarios.

## Test layers

### Unit tests (Vitest)

- Resume prompt builder: phase ordering, required prior response, required JD text/reference, no fabricated facts, source text treated as untrusted, link-only warning.
- Resume Studio AI API: server-side Cloudflare request format, only phase-relevant fields, auth/config gates, field and total-size boundaries, three-per-user/ten-global daily limits, generic provider failures, and output validation.
- File extraction: PDF/DOCX/TXT/Markdown success; unsupported file and >5 MB failure; exactly 5 MB accepted; empty text and malformed parser input errors.
- Contribution validation: required consent, category/difficulty allowlists, trimmed text min/max boundaries, likely PII flags, Unicode/whitespace normalization, duplicate-hash equality.
- Existing tracker logic: dates, reminders, CSV import/export, search/filter, and sample-data behavior.

### API tests

Use handler-level tests with deterministic database/auth mocks or an isolated ephemeral database. Never point tests at production.

- `GET /api/question-bank`: 200 in configured mode; only approved records; public field allowlist; safe unavailable response if database is not configured.
- `POST /api/question-bank`: unauthenticated rejection; missing/false consent rejection; valid contribution pending response; 12-character and 1,500-character boundaries; invalid category/difficulty; PII flag; same-hash duplicate 409; per-user six-per-24-hour request returns 429.
- Moderation GET/POST: unauthenticated rejection; authenticated non-moderator 403; moderator queue returns pending only; approve/reject/remove state transitions; invalid action/ID; repeated action returns not found; no submitter identity in queue/public projection.
- Existing sync and other owner-scoped APIs: verify user A cannot read, change, or delete user B's records.
- `POST /api/ai/resume-studio`: reject invalid phases, non-text and oversized fields before provider calls; reject signed-out/unconfigured requests; apply per-user and global limits; return no credentials or provider error details; never persist prompt or response content.

### Browser end-to-end tests (Playwright + TypeScript)

- Existing tracker smoke/regression coverage: guest launch, navigation, job CRUD/stage changes, filters/search, import/export, settings/sample data, reminders.
- Passwordless account entry: email form validation, one-time-link request payload, generic success state, disabled sign-in when server configuration is incomplete. A real mailbox/database sign-in test must use isolated credentials and a disposable database.
- Resume Studio: sample flow through all phases; copy/paste workflow; PDF/DOCX/TXT/Markdown extraction; unsupported and oversized upload; reload does not restore inputs; verify the phase disclosure appears and no request is sent until confirmation; mock the authenticated AI route and verify phase-specific request fields and response handling; assert the browser never calls Cloudflare directly.
- Interview: supported round type selection; question create/edit/delete; fields persist across navigation/reload where existing persistence supports it; private question list includes the owner's data only.
- Sharing: user explicitly selects one question, reviews privacy disclosure, must check consent, sends only question/category/difficulty/consent, and sees pending state; no answer, feedback, prep note, employer, role, or interviewer in payload.
- Shared bank: approved-only display, pending exclusion, malicious HTML is rendered as text, moderation controls hidden for non-moderators.

### Security and privacy cases

- Authorization bypass, missing session, malformed payload, invalid enum, oversized question, rate-limit bypass attempts, duplicate race, moderator allowlist case normalization.
- Public API response/schema allowlist assertions to prevent accidental internal-field leaks.
- Prompt injection text in resume/JD remains quoted as untrusted source data; it does not trigger a request without per-request confirmation.
- Confirmed AI calls use the app route only; requests are bounded and server-side, and no content is written to app logs or database records.
- PII detection flagged but does not publish; verify manual moderation is required.
- Ensure CI logs/artifacts do not contain real resumes, API keys, or production records.

## CI

`.github/workflows/jobtracker-ci.yml` runs `npm ci`, installs Playwright Chromium, then runs lint, type check, Vitest, and Playwright. It uploads `playwright-report/` and `test-results/` even on failure. CI uses no production credentials and the local Playwright server explicitly disables database access. No real-database CI job is currently configured.

## Current coverage and known gaps

- Existing additions cover Studio prompt generation and input boundaries, PDF/DOCX/TXT/Markdown browser extraction, Cloudflare route validation/auth/rate limits/provider failure handling, question validation/normalization, browser prompt flow and no-unconfirmed-call assertion, private question UI, explicit payload field selection, unsafe HTML text rendering, public response field allowlist, and unauthenticated API fail-closed behavior.
- Handler-level tests cover valid authenticated callbacks, non-moderator denial, moderator approval, validation, duplicate conflict, and rate-limit responses using mocks; API E2E covers unauthenticated fail-closed behavior and public response shape. Real authentication, database moderation transitions, rate-limit enforcement across requests, duplicate database races, migration application, account-deletion cascade, axe/Lighthouse, mobile viewport, and cross-browser checks remain unverified.
- Any test that requires sign-in/database must use isolated test users and disposable database state. Email-provider tests must mock delivery or use a test mailbox; never send test links to real users. Do not weaken production authorization to make tests pass.
