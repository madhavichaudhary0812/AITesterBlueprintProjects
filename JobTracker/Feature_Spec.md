# Job Tracker: Resume, Interview Questions, and Question Bank

## Scope Baseline

### In scope

- Resume & JD Studio for local resume input, three preparatory prompt stages, and user-controlled external prompt/response exchange.
- Private interview-round question records, including answers, difficulty, feedback, and preparation notes.
- Private-by-default personal question search and an opt-in anonymous shared question bank with human moderation.
- Automated checks for existing behavior and the new UI, API boundaries, privacy rules, and security-sensitive cases.
- Documentation of future user-owned AI options. Direct AI integration is not approved or part of this implementation.
- Simple passwordless email sign-in that creates a private tracker account after email verification.

### Out of scope

- Phase 4 model-generated resume rewriting, direct provider calls, provider OAuth/API key storage, or MCP model access.
- Final generated resume PDF/DOCX export.
- Automatic publication or AI moderation of shared questions.
- Fetching job description URLs or silently sending resume/JD content to a third party.

## User Scenarios & Testing

### P1 — Review resume and job description without app-owned AI

As a job seeker, I want to provide my resume and job description, create staged prompts, and paste results from an external tool so that I can use a provider I choose without the app spending AI credits.

**Acceptance:** Given resume text or a supported local document and a JD text or reference link, when I advance through Phases 1–3, then the app presents the appropriate prompt and response fields, makes no model-provider request, does not persist raw Studio input, and clearly marks a link-only JD as unverified.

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
- **REQ-005 — External-tool boundary:** Given any Studio stage, when the user uses it, then the app makes no AI-provider network request and sends no prompt automatically; prompt copying and response pasting are user-initiated and accompanied by an external-provider privacy/billing warning.
- **REQ-006 — Interview question records:** Given an interview round, when the owner creates or edits a question, then they can record category, question, answer, difficulty, feedback, and preparation notes; supported categories include HR, programming/coding, technical, system design, managerial, behavioural, final, and other.
- **REQ-007 — Personal privacy:** Given an interview question or answer, when it is stored or displayed, then it remains private to its owner and is not included in shared Question Bank reads or submissions by default.
- **REQ-008 — Explicit sharing:** Given a personal question, when the owner chooses anonymous sharing and confirms consent, then only question text, category, and optional difficulty are submitted; answers, feedback, preparation notes, company, role, interviewer, and public author identity are excluded.
- **REQ-009 — Moderated publication:** Given a valid contribution, when it is submitted, then it remains pending and is excluded from public reads until an authorized moderator approves it.
- **REQ-010 — Contribution safeguards:** Given a contribution, when it is validated, then consent and field constraints are enforced, submissions are rate-limited, exact normalized duplicates are rejected, and likely identifying email/phone/URL patterns are flagged for human review.
- **REQ-011 — Moderator authorization:** Given a moderation request, when the requester is not a signed-in account on the explicit moderator allowlist, then the request is denied without exposing queue data.
- **REQ-012 — Safe public representation:** Given an approved contribution, when the public bank is read, then only the question, category, optional difficulty, ID, and submission date are returned.
- **REQ-013 — Continuous validation:** Given a push or pull request affecting JobTracker, when CI runs, then lint, type-check, unit tests, and browser E2E tests execute and test reports are retained.
- **REQ-014 — Phase 4 approval gate:** Given a proposal for direct user-owned AI access, when implementation is considered, then it remains deferred until the application owner approves a documented provider, billing, privacy, and credential-security approach.
- **REQ-015 — Passwordless email account:** Given a user who enters an email address, when they open a valid one-time link sent to that address, then the app signs them in or creates their account on first use without asking for a password.
- **REQ-016 — Private account data:** Given two signed-in users, when either user views or syncs tracker records, then only records scoped to that user's account are returned or changed.

## Non-Functional Requirements

- **Privacy:** Raw Studio content is not persisted or sent to application APIs. Personal interview records remain user-scoped. Shared content is anonymous in public responses.
- **Security:** Authentication is required for submissions and moderation; moderator authorization is server-side; contributions are bounded, rate-limited, escaped on display, and never auto-published.
- **Usability:** The Studio clearly communicates the active phase, required input, errors, the optional nature of external AI, and the fact that URL content is unverified.
- **Reliability:** A failure to configure the database disables cloud sharing safely; it must not expose pending data or make a contribution appear successful.
- **Authentication:** Email sign-in links are single-use, expire within 15 minutes, and require server-side mail/database configuration; login does not grant inbox access.
- **Cost:** Phases 1–3 introduce no app-owned model/API usage.
- **Accessibility and responsiveness:** New pages support keyboard navigation, labelled controls, readable status/errors, and narrow/mobile viewports.

## Success Criteria

- 100% of local-file tests verify extraction support for the four documented formats and rejection of unsupported or over-5-MB input.
- 100% of Studio end-to-end flows complete Phases 1–3 without any request to the supported AI-provider API origins.
- 100% of personal question records remain available in the owner's private view and are excluded from the anonymous submission payload except for the explicitly selected question/category/difficulty.
- 100% of public Question Bank responses contain only approved records and the allowlisted public fields.
- 100% of unauthorized moderation and unauthenticated contribution requests fail closed.
- A relevant pull request receives automated lint, type-check, unit, and browser E2E results with an inspectable Playwright artifact.

## Key Entities

- **Interview round:** Owner-scoped interview event attached to an application; contains private round metadata and question list.
- **Interview question:** Private question and optional answer, difficulty, feedback, and preparation notes nested in an owner's interview data.
- **Question contribution:** Separate opt-in shared record with normalized duplicate key, moderation status, PII-review flag, and internal submitter/moderator references.
- **Resume/JD session input:** Browser-memory text and local file content used to construct prompts; not a persistent application record.
- **Prompt-stage response:** User-pasted external output used to create the next prompt; retained only in the active page session unless the user chooses another action.

## Assumptions

- A public shared bank is useful only when questions are reviewed by a human; pattern detection is a flag, not a guarantee of confidentiality.
- Signed-in users may contribute a question only after explicit consent; guest users can still manage their own local interview data.
- The database and signed-in authentication remain optional for core local tracker use.
- Provider terms and billing can change; direct AI integration requires renewed review and approval.
