# Job Tracker By Madhavi — web app

Next.js app built from `../jobTracker_RicePrmopt.md`, `../jobTracker_Requirement.md` and the prototype `../index.html`, one milestone at a time.

## Status

| Milestone | Scope | State |
|---|---|---|
| 1. Foundation | Project setup, design system, guest mode (IndexedDB via Dexie), sample data, settings, PWA/offline | Existing |
| 2. Tracker | Today, Board, Table, Calendar, job management, search, filters, import/export | Existing |
| 3. Reminders | In-browser reminder engine, follow-ups, bell and permissions | Existing |
| 4. Accounts and sync | Google sign-in, Prisma/Postgres sync, server reminders, Gmail and admin status | Existing; requires deployment configuration |
| 5. Depth and insights | Interviews and private question records, Resume & JD Studio (Phases 1–3), anonymous moderated Question Bank; other depth modules remain separate | Partially implemented |
| 6. Chrome extension | Save from job sites and alerts | Not verified as part of this change |
| 7. Hardening | CI automation, accessibility, performance and deployment verification | In progress |

The Studio uses prompts the user can copy to an external tool and paste results back. It does not call an AI provider. Phase 4 AI integrations and final resume generation are deferred pending approval.

## Run locally

Requires Node.js 20.9 or newer.

```bash
npm install
npm run dev            # http://localhost:3000 (service worker off in dev)
npm run build && npm run start   # production build, service worker on
```

Milestone 1 needs no environment variables. All data stays in the browser (IndexedDB database `job-tracker`).

Resume Studio file parsing is local to the browser. Supported types are PDF, DOCX, TXT, and Markdown, up to 5 MB. No resume/JD input is persisted by the Studio. A copied prompt can contain sensitive data; only share it with an external provider after reviewing that provider's privacy and billing terms.

### Enable Google sign-in locally

Google sign-in is disabled unless the server has all four values: `DATABASE_URL` (reachable PostgreSQL), `AUTH_SECRET`, `GOOGLE_CLIENT_ID`, and `GOOGLE_CLIENT_SECRET`. Set them in the ignored `JobTracker/web/.env` file, then restart the app. Generate an auth secret with `openssl rand -base64 32`. Create a Google OAuth **Web application** client and add this authorized redirect URI for the default local port:

```text
http://localhost:3000/api/auth/callback/google
```

If running on another port, use that exact port in the redirect URI. In Vercel, set the same four variables under the project's Environment Variables for the environments you will test, and add `https://<your-vercel-host>/api/auth/callback/google` to the Google OAuth client's authorized redirect URIs. Never commit `.env` or paste OAuth secrets into chat. Guest mode is expected while any required value is missing.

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

Guest mode works without cloud credentials. Cloud sync and authenticated Question Bank submissions require the existing database and authentication configuration. Set `QUESTION_BANK_MODERATOR_EMAILS` to a comma-separated allowlist of signed-in moderator emails to enable moderator access. If that allowlist is empty, no account can moderate. Shared submissions remain pending until a moderator approves them.

Question contributions are optional and require explicit consent. Public reads return approved question, category, difficulty, and submission date only; answers and private interview notes are never part of a contribution.

## Deploy to Vercel

The configured Vercel project uses **Root Directory** `JobTracker/web`. Cloud functionality also requires the applicable database, Auth.js/Google, and Gmail settings. Do not configure production credentials in GitHub Actions; CI uses the guest-mode app for browser tests.

## Structure

```
src/app/             pages (App Router), service worker (sw.ts), Serwist route, manifest
src/components/      app shell, sidebar, top bar, toast with Undo, confirm dialog, empty state
src/lib/             Dexie database, types, sample data, preferences, theme, dates
tests/unit/          Vitest (fake-indexeddb)
tests/e2e/           Playwright
```

See `../jobTracker_Requirement.md`, `../Feature_Spec.md`, `../Architecture.md`, `../UI_Design.md`, `../Implementation_Plan.md`, `../Automation_Test_Strategy.md`, and `../AI_Integration_Recommendation.md` for current scope, design and rollout decisions.
