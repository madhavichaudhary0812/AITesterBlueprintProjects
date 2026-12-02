# Job Tracker By Madhavi — web app

Next.js app built from `../jobTracker_RicePrmopt.md`, `../jobTracker_Requirement.md` and the prototype `../index.html`, one milestone at a time.

## Status

| Milestone | Scope | State |
|---|---|---|
| 1. Foundation | Project setup, design system, guest mode (IndexedDB via Dexie), sample data, settings, PWA/offline | Existing |
| 2. Tracker | Today, Board, Table, Calendar, job management, search, filters, import/export | Existing |
| 3. Reminders | In-browser reminder engine, follow-ups, bell and permissions | Existing |
| 4. Accounts and sync | Email/password accounts, email verification, password reset, protected portal, Prisma/Postgres sync, server reminders, Gmail and admin status | Implemented; requires deployment configuration |
| 5. Depth and insights | Interviews and private question records, Resume & JD Studio (Phases 1–3), anonymous moderated Question Bank; other depth modules remain separate | Partially implemented |
| 6. Chrome extension | Save from job sites and alerts | Not verified as part of this change |
| 7. Hardening | CI automation, accessibility, performance and deployment verification | In progress |

The Studio keeps manual prompt-and-paste available and optionally supports confirmed Cloudflare Workers AI analysis for Phases 1–3. Resume rewriting and final resume generation remain out of scope.

## Run locally

Requires Node.js 20.9 or newer.

```bash
npm install
npm run dev            # http://localhost:3000 (service worker off in dev)
npm run build && npm run start   # production build, service worker on
```

Milestone 1 needs no environment variables. All data stays in the browser (IndexedDB database `job-tracker`).

Resume Studio file parsing is local to the browser. Supported types are PDF, DOCX, TXT, and Markdown, up to 5 MB. No resume/JD input is persisted by the Studio. A copied prompt can contain sensitive data; only share it with an external provider after reviewing that provider's privacy and billing terms.

### Optional Cloudflare AI for Resume Studio

The feature is off until both server environment variables are set:

- `CLOUDFLARE_ACCOUNT_ID`
- `CLOUDFLARE_API_TOKEN` — create a Cloudflare Workers AI API token with the documented Workers AI permissions; never put the token in browser code or commit it.

The feature also requires the app's signed-in account configuration (`DATABASE_URL`, `AUTH_SECRET`, `GMAIL_USER`, and `GMAIL_APP_PASSWORD`). The API sends only the selected phase's relevant text to Cloudflare after the user confirms each request. The app does not save the prompt or result; it uses the existing `RateLimit` table for counters only. Limits are three requests per signed-in user and ten total requests per UTC day (reset at 00:00 UTC). Inputs are limited to 20,000 characters per field/40,000 total, and output is capped at 1,200 tokens. Manual mode remains available when AI is unconfigured or limited.

Cloudflare currently documents 10,000 Workers AI Neurons/day at no charge on Workers Free; additional use requires Workers Paid and is billed above that free allocation. On Workers Free, requests fail after the daily allocation is exhausted. Request counts are not an exact neuron budget, and quotas/model availability can change. If zero spend is required, use a Workers Free account and do not upgrade or enable paid billing. Monitor usage in Cloudflare's dashboard.

Cloudflare states that standard Workers AI inference inputs/outputs are not retained after processing and are not used to train models, subject to stated exceptions; operational metadata may be retained. Review the current [Workers AI data-usage terms](https://developers.cloudflare.com/workers-ai/platform/data-usage/) and [pricing/limits](https://developers.cloudflare.com/workers-ai/platform/pricing/) before enabling it.

For Vercel, add both Cloudflare variables as server-side environment variables for the desired Preview/Production environments, save, and redeploy. Do not share the token in chat or expose it in a `NEXT_PUBLIC_` variable.

### Enable authentication locally

Users can create an account with their name, email and password, then verify the email using a one-time link. Verified users can sign in with email/password or request an email sign-in link. Password reset links are single-use and expire after one hour. The email verification and sign-in link expires after 15 minutes.

Authentication needs a reachable PostgreSQL database plus `AUTH_SECRET`, `GMAIL_USER`, and `GMAIL_APP_PASSWORD`. Generate the auth secret with `openssl rand -base64 32`. For Gmail SMTP, create an App Password in the sender Google account (two-step verification must be enabled). Put these values in the ignored `JobTracker/web/.env` file and restart the app. Do not use the account's normal password or commit these secrets.

Apply the schema migration before using the updated app:

```bash
npx prisma migrate deploy
```

In Vercel, set the same variables under the project's Environment Variables and redeploy; the configured Vercel build runs pending Prisma migrations when `DATABASE_URL` is present. Authentication stays unavailable while any required value is missing. Gmail SMTP has sending limits, so it is suitable for low-volume testing; a transactional email service may be needed if usage grows. No Gmail inbox access is requested.

Unauthenticated visitors see only the login and create-account screens; protected pages redirect to login and authenticated APIs require a session. Registration requires first name, last name, email and a strong password. Profile details are prefilled from registration, and changing the sign-in email requires confirming a link sent to the new address. Users can set or change their password from Profile. Existing passwordless accounts can request a sign-in link from the login screen, then set a password from Profile. Switching accounts in one browser clears the previous account's local records before syncing the new account; legacy guest records are offered for merging only after explicit consent.

Auth.js uses JWT sessions for credentials login. Existing users may need to sign in again after deployment. Passwords are stored as scrypt hashes; reset tokens are stored as hashes and consumed once.

## Checks

```bash
npm run typecheck
npm run lint
npm test               # Vitest unit tests
npx playwright install chromium   # once
npm run test:e2e       # Playwright, builds and serves on port 3100
```

GitHub Actions runs lint, type-check, unit tests, and Playwright E2E tests on relevant pushes and pull requests. The Playwright HTML report and test results are uploaded as artifacts.

## Cloud features and Question Bank moderation

Guest mode works without cloud credentials. Cloud sync and authenticated Question Bank submissions require the database, `AUTH_SECRET`, `GMAIL_USER`, and `GMAIL_APP_PASSWORD`. Set `QUESTION_BANK_MODERATOR_EMAILS` to a comma-separated allowlist of signed-in moderator emails to enable moderator access. If that allowlist is empty, no account can moderate. Shared submissions remain pending until a moderator approves them.

Question contributions are optional and require explicit consent. Public reads return approved question, category, difficulty, and submission date only; answers and private interview notes are never part of a contribution.

## Deploy to Vercel

The configured Vercel project uses **Root Directory** `JobTracker/web`. Cloud functionality also requires the applicable database, Auth.js secret, and Gmail SMTP settings. Do not configure production credentials in GitHub Actions; CI uses the guest-mode app for browser tests.

## Structure

```
src/app/             pages (App Router), service worker (sw.ts), Serwist route, manifest
src/components/      app shell, sidebar, top bar, toast with Undo, confirm dialog, empty state
src/lib/             Dexie database, types, sample data, preferences, theme, dates
tests/unit/          Vitest (fake-indexeddb)
tests/e2e/           Playwright
```

See `../jobTracker_Requirement.md`, `../Feature_Spec.md`, `../Architecture.md`, `../UI_Design.md`, `../Implementation_Plan.md`, `../Automation_Test_Strategy.md`, and `../AI_Integration_Recommendation.md` for current scope, design and rollout decisions.
