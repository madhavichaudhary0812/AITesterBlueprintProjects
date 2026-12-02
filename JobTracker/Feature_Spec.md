# Job Tracker: Resume, Interview Questions, and Question Bank

## Scope Baseline

### In scope

- Resume & JD Studio for local resume input, three preparatory prompt stages, and user-controlled external prompt/response exchange.
- Private interview-round question records, including answers, difficulty, feedback, and preparation notes.
- Private-by-default personal question search and an opt-in anonymous shared question bank with human moderation.
- Automated checks for existing behavior and the new UI, API boundaries, privacy rules, and security-sensitive cases.
- Optional Cloudflare Workers AI analysis for Resume Studio Phases 1–3, gated by per-request user confirmation and strict daily limits.
- Simple passwordless email sign-in that creates a private tracker account after email verification.

### Out of scope

- Phase 4 model-generated resume rewriting, final file export, other provider integrations, user API-key storage, OAuth, or MCP model access.
- Automatic publication or AI moderation of shared questions.
- Fetching job description URLs or automatically sending resume/JD content to a third party.

## User Scenarios & Testing

### P1 — Use the manual Resume Studio workflow

As a job seeker, I want to provide my resume and job description, create staged prompts, and paste results from an external tool so that I can keep using the Studio without using the optional in-app AI service.

**Acceptance:** Given resume text or a supported local document and a JD text or reference link, when I advance through Phases 1–3, then the app presents the appropriate prompt and response fields, makes no provider request unless I separately confirm Cloudflare AI for a phase, does not persist raw Studio input, and clearly marks a link-only JD as unverified.

### P1 — Request optional Cloudflare analysis

As a signed-in job seeker, I want to review and confirm the exact Resume Studio phase before sending its relevant text to Cloudflare Workers AI so that I can choose between an in-app analysis and the existing manual workflow.

**Acceptance:** Given the server is configured and I am signed in, when I confirm a Phase 1, 2, or 3 request, then only that phase's inputs are sent through the authenticated server route, the response is shown as unverified AI output, and no resume/JD/response text is stored by the app.

### P1 — Keep interview questions private

As a job seeker, I want to record questions and my answers, feedback, difficulty, and preparation notes against a specific interview round so that my preparation history remains useful and private.

**Acceptance:** Given an interview round, when I create, edit, or delete a question, then the record is associated with that round and only visible to its owner in local and signed-in views.

### P1 — Search my private questions and approved shared questions

As a job seeker, I want to find my own questions and browse safe, approved questions contributed by others so that I can prepare without exposing private interview material.

**Acceptance:** Given the Question Bank, when I view it, then my private records remain separate from approved public records and public responses do not include contributor identity, personal answers, or notes.

### P2 — Voluntarily contribute a question

As a job seeker, I want to choose one question and explicitly consent to anonymous sharing so that I can help others without publishing my interview details.

**Acceptance:** Given an explicit consent action, when I submit a question, then only its text, category, and optional difficulty enter a pending moderation queue; the question is not public until approved.

### P2 — Moderate contributions safely

As an authorized moderator, I want to review, approve, reject, or remove contributions so that potentially identifying or confidential content is not automatically published.

**Acceptance:** Given a signed-in moderator on the configured allowlist, when they act on a pending contribution, then the status changes and the action is recorded; other users cannot read or change the queue.

### P1 — Prevent regressions with automated checks

As a maintainer, I want automated checks on pushes and pull requests so that existing tracker behavior and new privacy/security boundaries are continuously validated.

**Acceptance:** Given a relevant change, when GitHub Actions runs, then lint, type checks, unit tests, and Playwright E2E tests run and the Playwright report is retained as a workflow artifact.

### P1 — Sign in without a password

As a job seeker, I want to enter my email and receive a one-time sign-in link so that I can create or access my own private tracker without creating a password or configuring a Google account.

**Acceptance:** Given a valid email address, when I request and open an unexpired sign-in link, then I am signed into my existing account or a new user-scoped account is created, and my tracker data is separate from other users.

## Functional Requirements

- **REQ-001 — Resume input:** Given a user on Resume & JD Studio, when they paste resume text or select a PDF, DOCX, TXT, or Markdown file no larger than 5 MB, then the Studio accepts the input; unsupported formats and oversized files produce a clear error.
- **REQ-002 — Local processing:** Given a selected resume file, when text is extracted, then extraction occurs in the browser and the Studio does not upload or persist the raw resume text or file.
- **REQ-003 — JD input:** Given a user preparing a job match, when they paste JD text or enter a reference URL, then the Studio uses entered text and treats a URL as a reference only; it does not fetch the URL.
- **REQ-004 — Staged prompts:** Given valid inputs and required prior responses, when the user advances from Phase 1 to Phase 3, then the Studio produces resume review, one consolidated missing-facts template, and JD analysis prompts in order; required missing prior responses prevent advancing.
- **REQ-005 — Explicit AI choice:** Given any Studio stage, when the user has not confirmed an AI request, then the app does not send its inputs; manual prompt copying remains user initiated and displays an external-provider privacy/billing warning.
- **REQ-006 — Interview question records:** Given an interview round, when the owner creates or edits a question, then they can record category, question, answer, difficulty, feedback, and preparation notes; supported categories include HR, programming/coding, technical, system design, managerial, behavioural, final, and other.
- **REQ-007 — Personal privacy:** Given an interview question or answer, when it is stored or displayed, then it remains private to its owner and is not included in shared Question Bank reads or submissions by default.
- **REQ-008 — Explicit sharing:** Given a personal question, when the owner chooses anonymous sharing and confirms consent, then only question text, category, and optional difficulty are submitted; answers, feedback, preparation notes, company, role, interviewer, and public author identity are excluded.
- **REQ-009 — Moderated publication:** Given a valid contribution, when it is submitted, then it remains pending and is excluded from public reads until an authorized moderator approves it.
- **REQ-010 — Contribution safeguards:** Given a contribution, when it is validated, then consent and field constraints are enforced, submissions are rate-limited, exact normalized duplicates are rejected, and likely identifying email/phone/URL patterns are flagged for human review.
- **REQ-011 — Moderator authorization:** Given a moderation request, when the requester is not a signed-in account on the explicit moderator allowlist, then the request is denied without exposing queue data.
- **REQ-012 — Safe public representation:** Given an approved contribution, when the public bank is read, then only the question, category, optional difficulty, ID, and submission date are returned.
- **REQ-013 — Continuous validation:** Given a push or pull request affecting JobTracker, when CI runs, then lint, type-check, unit tests, and browser E2E tests execute and test reports are retained.
- **REQ-014 — New-provider approval gate:** Given a proposal for an AI provider other than the approved limited Cloudflare integration, when implementation is considered, then it remains deferred until the application owner approves a documented provider, billing, privacy, and credential-security approach.
- **REQ-015 — Passwordless email account:** Given a user who enters an email address, when they open a valid one-time link sent to that address, then the app signs them in or creates their account on first use without asking for a password.
- **REQ-016 — Private account data:** Given two signed-in users, when either user views or syncs tracker records, then only records scoped to that user's account are returned or changed.
- **REQ-017 — Per-request consent:** Given a configured signed-in user, when they select Cloudflare AI, then a confirmation clearly identifies the phase data to be sent and no request is made until the user confirms.
- **REQ-018 — Data minimization and non-persistence:** Given an AI request, when the app processes it, then the server sends only the inputs needed for that phase, keeps credentials server-side, does not log or persist source/response text, and stores only rate-limit counters.
- **REQ-019 — Daily usage caps:** Given an AI request, when the signed-in user has made three requests in the current UTC day or the app has reached ten requests in the current UTC day, then the server returns a rate-limit response without calling Cloudflare.
- **REQ-020 — Manual fallback:** Given AI is unavailable, unconfigured, or rate-limited, when the user continues in Resume Studio, then the existing prompt-copy/paste workflow remains usable.
- **REQ-021 — Limited scope:** Given an AI request, when it is processed, then it performs only Resume Studio Phases 1–3; it does not rewrite a resume, export a file, or perform a Phase 4 task.

## Non-Functional Requirements

- **Privacy:** Raw Studio content is not persisted. Cloudflare receives only phase-specific text after explicit consent. Personal interview records remain user-scoped. Shared content is anonymous in public responses.
- **Security:** Authentication is required for AI requests, submissions, and moderation; provider credentials remain server-side; inputs and outputs are bounded; rate limits are enforced; contributions are escaped on display and never auto-published.
- **Usability:** The Studio clearly communicates the active phase, required input, errors, the optional nature of external AI, and the fact that URL content is unverified.
- **Reliability:** A failure to configure the database disables cloud sharing safely; it must not expose pending data or make a contribution appear successful.
- **Authentication:** Email sign-in links are single-use, expire within 15 minutes, and require server-side mail/database configuration; login does not grant inbox access.
- **Cost:** The Cloudflare integration is intended for a Workers Free account, which currently has a daily 10,000-Neuron allocation; it must not be enabled on a paid plan when zero spend is required. The app caps requests at three per user and ten total per UTC day, but request counts do not guarantee a neuron total and provider quotas/terms can change.
- **Accessibility and responsiveness:** New pages support keyboard navigation, labelled controls, readable status/errors, and narrow/mobile viewports.

## Success Criteria

- 100% of local-file tests verify extraction support for the four documented formats and rejection of unsupported or over-5-MB input.
- 100% of Studio flows make no Cloudflare request until the user explicitly confirms; confirmed requests use only the selected phase's inputs.
- After three requests by one user or ten total app requests in a UTC day, the API rejects further requests without invoking Cloudflare.
- 100% of personal question records remain available in the owner's private view and are excluded from the anonymous submission payload except for the explicitly selected question/category/difficulty.
- 100% of public Question Bank responses contain only approved records and the allowlisted public fields.
- 100% of unauthorized moderation and unauthenticated contribution requests fail closed.
- A relevant pull request receives automated lint, type-check, unit, and browser E2E results with an inspectable Playwright artifact.

## Key Entities

- **Interview round:** Owner-scoped interview event attached to an application; contains private round metadata and question list.
- **Interview question:** Private question and optional answer, difficulty, feedback, and preparation notes nested in an owner's interview data.
- **Question contribution:** Separate opt-in shared record with normalized duplicate key, moderation status, PII-review flag, and internal submitter/moderator references.
- **Resume/JD session input:** Browser-memory text and local file content used to construct manual or confirmed AI prompts; not a persistent application record.
- **Prompt-stage response:** User-pasted external output used to create the next prompt; retained only in the active page session unless the user chooses another action.
- **AI request counter:** Existing `RateLimit` rows used to enforce per-user and global daily request caps; no request content or AI response is recorded.

## Assumptions

- A public shared bank is useful only when questions are reviewed by a human; pattern detection is a flag, not a guarantee of confidentiality.
- Signed-in users may contribute a question only after explicit consent; guest users can still manage their own local interview data.
- The database and signed-in authentication remain optional for core local tracker use.
- Cloudflare plan, free quota, model availability, and provider terms can change; this integration does not make a paid Cloudflare plan free or guarantee a specific neuron cost.
