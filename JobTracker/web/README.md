# Job Tracker By Madhavi — web app

Next.js app built from `../jobTracker_RicePrmopt.md`, `../jobTracker_Requirement.md` and the prototype `../index.html`, one milestone at a time.

## Status

| Milestone | Scope | State |
|---|---|---|
| 1. Foundation | Project setup, design tokens, sidebar + top bar, guest mode (IndexedDB via Dexie), sample data, settings shell, PWA/offline | Done |
| 2. Tracker | Today, Board, Table, Calendar, Add job, job drawer, search, filters, import/export, shortcuts | Not started |
| 3. Reminders | In-browser reminder engine, Follow-ups, bell, pop-up permission | Not started |
| 4. Accounts and sync | Google sign-in, Neon + Prisma, sync API, server reminders, Gmail, digest, admin status | Not started |
| 5. Depth and insights | Interviews, Contacts, Companies, Resumes, Offers, Goals, Insights | Not started |
| 6. Chrome extension | Save from any site, pop-up alerts | Not started |
| 7. Hardening | Full tests, accessibility, Lighthouse, deployment guide | Not started |

Pages for later milestones already exist with their prototype heading and an empty state.

## Run locally

Requires Node.js 20.9 or newer.

```bash
npm install
npm run dev            # http://localhost:3000 (service worker off in dev)
npm run build && npm run start   # production build, service worker on
```

Milestone 1 needs no environment variables. All data stays in the browser (IndexedDB database `job-tracker`).

## Checks

```bash
npm run typecheck
npm run lint
npm test               # Vitest unit tests
npx playwright install chromium   # once
npm run test:e2e       # Playwright, builds and serves on port 3100
BASE_URL=https://jobtracker-phi-gold.vercel.app npm run test:e2e   # same tests against the live site
```

Live site: https://jobtracker-phi-gold.vercel.app (Vercel project `jobtracker`, Root Directory `JobTracker/web`, deploys from `main`).

## Deploy to Vercel (later)

1. Push the repository to GitHub.
2. In Vercel: Add New → Project → import the repo.
3. Set **Root Directory** to `JobTracker/web` (framework preset: Next.js).
4. Deploy, then open `https://<project>.vercel.app`.

Environment variables (`DATABASE_URL`, `AUTH_SECRET`, Google and Gmail keys, etc.) are only needed from milestone 4.

## Structure

```
src/app/             pages (App Router), service worker (sw.ts), Serwist route, manifest
src/components/      app shell, sidebar, top bar, toast with Undo, confirm dialog, empty state
src/lib/             Dexie database, types, sample data, preferences, theme, dates
tests/unit/          Vitest (fake-indexeddb)
tests/e2e/           Playwright
```
