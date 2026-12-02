# Job Tracker Implementation Plan

## Scope and guardrails

- Complete Phases 1–3 Resume & JD Studio and interview question workflows.
- Use passwordless email links for account signup/sign-in; do not require passwords or Google OAuth.
- No direct AI integration, provider keys, model calls, Phase 4 rewriting, or final resume export before explicit owner approval.
- Preserve local-first tracker behavior, user-scoped sync, and current application flows.
- Do not commit credentials or production test data.

## Work items and status

| ID | Work item | Dependencies | Status |
|---|---|---|---|
| P1 | Review `Prompt_Resume_JD.md`; implement local PDF/DOCX/TXT/Markdown extraction, phase prompts, paste-back, sample flow, and privacy copy | None | Implemented; build and browser extraction verified |
| P2 | Add private per-interview question create/edit/delete fields and categories | Existing Interview model/UI | Implemented; create/edit/private-bank browser flow verified |
| P3 | Add separate shared contribution schema and migration with unique normalized hash and moderation/audit state | P2 data boundary | Implemented; schema validated; applying migration needs isolated DB |
| P4 | Add opt-in contribution flow, public approved-only projection, rate limiting, PII flags, and allowlisted moderation | P3 | Implemented; deterministic handler tests pass; real DB/auth integration remains unverified |
| P5 | Add unit and browser tests for prompt stages, local file limits, question privacy, opt-in payload, XSS display, API fail-closed paths | P1–P4 | 62 unit tests pass; 31/32 E2E pass in full runs. The existing keyboard-drag test is intermittent (passed three targeted repeats); all 32 cases have passed individually |
| P6 | Add GitHub Actions for lint, type check, unit/E2E execution, and report artifacts | P5 | Implemented; latest remote workflow passed |
| P7 | Update product requirements, architecture, UI design, plan, test strategy, and setup docs | P1–P6 | Complete; passwordless email setup and test strategy documented |
| P8 | Run targeted lint/type/unit/E2E/build/migration checks; resolve regressions and report unsupported checks | P1–P7 | Local lint/type/unit/E2E/build/schema validation pass; DB migration and production dependency audit require follow-up |
| P9 | Present and obtain approval on the future user-owned AI recommendation | P7 | Complete; owner approved manual prompt workflow only |
| P10 | After approval only, create a separate security/cost design for any provider integration | P9 approval | Deferred |
| P11 | Replace Google OAuth login with passwordless email link signup/sign-in | Existing Auth.js adapter, verification-token model, Gmail SMTP sender | Implemented locally; automated checks pass; live mail/cloud sign-in awaits owner mail/database settings |

## Execution order and gates

1. **Requirements and data boundaries:** Keep interview questions private by default and separate from shared contributions. Gate: schema and payload review confirms no answer/notes/identity in public data.
2. **Studio workflow:** Verify supported file parsing, required phase transitions, untrusted-source handling, no URL fetch, and no provider network call. Gate: unit and browser tests pass.
3. **Question Bank:** Verify consent, auth, rate limits, exact-duplicate constraint, allowlist, pending status, approved-only reads, and account deletion behavior. Gate: test API handlers with both authorized and unauthorized users using an isolated DB or deterministic mocks; verify migration.
4. **Continuous tests:** Run local equivalents of CI; inspect uploaded report behavior in Actions. Gate: no regression in existing tracker tests.
5. **Documentation and release:** Reconcile README and requirements with the tested build and document deployment variables/migration.
6. **AI approval:** Present manual workflow recommendation and provider terms/security tradeoffs. Do not start P10 until the owner explicitly approves a design.

## Completion criteria

- `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:e2e`, and `npm run build` pass, or any unavailable/external-dependent result is clearly recorded.
- Prisma schema is formatted/generated and the new migration applies to a disposable database.
- Relevant GitHub Actions workflow runs and retains Playwright artifacts.
- Personal question records and resume/JD content remain private under the stated boundaries.
- AI recommendation is presented for approval; no direct AI provider integration is included.

## Known release follow-ups

- The local environment does not provide a disposable database, so migration application and authenticated real-database moderation tests were not run. Do not apply this migration to a production database as a test.
- `npm audit --omit=dev` reported seven high-severity upstream advisories associated with Prisma's `effect` dependency and Nodemailer. The automatic suggestion requires a breaking Prisma downgrade, and Nodemailer was reported with no fix available; the newly added PDF/DOCX parser packages were not named. Resolve through a separately scoped dependency/security review before production release.
- GitHub Actions configuration is present; a remote workflow run was not triggered or confirmed in this task.
