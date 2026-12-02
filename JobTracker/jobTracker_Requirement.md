# Job Tracker: Product Requirements

Dec 1, 2026 · @Madhavi Chaudhary

Job Tracker By Madhavi is a public web app on Vercel, plus a Chrome extension, that tracks every application end to end. Anyone can start without an account; optional passwordless email sign-in adds private cloud sync and Gmail reminders. Resume Studio optionally uses a narrowly scoped Cloudflare Workers AI free-tier integration after explicit consent; broader AI features remain proposed.

## Problem, users and success

**Problem.** Job seekers juggle dozens of applications across job boards, inboxes and spreadsheets. They miss deadlines and follow-ups, forget which CV they sent, and can't tell which efforts actually lead to interviews. Spreadsheet templates track status but never remind or explain.

| Persona | Situation | What they need most |
| --- | --- | --- |
| Fresher / bulk applier | 50–200 applications, campus and off-campus, little feedback | Fast job saving, deadlines, follow-up reminders, which source works |
| Experienced switcher | 10–30 targeted roles while employed; notice period matters | Contacts and referrals, interview log, offer comparison, discreet reminders |
| Career returner / changer | New field, unsure what works | Resume version results, weekly goal, funnel insights |

**Success measures** (proposed targets, to confirm):

| Measure | Target |
| --- | --- |
| Activation: new users who add 5+ applications in their first 7 days | 40% |
| Reminders acted on (marked done or opened) | 50% |
| Users active in week 4 after sign-up | 25% |
| Users who turn on at least one notification channel | 70% |

**Product analytics:** PostHog records sign-up, application added, reminder sent and acted on, notification permission granted or denied, so these measures can be tracked. No application content is sent to analytics.

## Decisions

| Question | Decision |
| --- | --- |
| Platform | Next.js web app deployed on Vercel, publicly available |
| Reminders | Email to the user's Gmail inbox, Chrome extension pop-ups, in-app bell |
| Audience | Anyone: open sign-up, every user's data private to them |
| v1 scope | Phase 1 (tracker) + Phase 2 (insights) + Phase 3 (interviews, contacts, offers, Today view) |
| AI | Owner-approved Cloudflare Workers AI analysis for Resume Studio Phases 1–3 only; broader AI assistant remains proposed |
| Name | Job Tracker By Madhavi |
| Domain | None for now: the app runs on the free vercel.app address. Reminder and sign-in emails use the owner's Gmail app password for low-volume testing (personal Gmail has sending limits) |
| Scale | Free, non-commercial, under 500 users in the first 3 months; free plans of Vercel, Neon and Resend/Gmail |
| Cost rule | Use free plans only. Cloudflare AI is enabled only on Workers Free if zero spend is required; the app's request caps do not guarantee a neuron total and Cloudflare's paid plan can bill over the free allocation |
| Legal pages | Privacy policy and terms issued by Job Tracker By Madhavi; each user agrees in their own name at sign-up |
| Admin alerts | No alert email. An admin status page shows the last reminder run, failed sends and recent errors |
| Accounts | Guest first: no sign-up, data stays in the browser and works offline. Optional passwordless email sign-in creates a private account on first verified link and enables cloud sync (decided 2 Dec) |
| Stack vs a simple localhost tracker | Keep Next.js + Dexie (IndexedDB) + optional cloud, not Vite-only with no backend: the backend is what makes Gmail reminders, cross-device sync and alerts while the app is closed possible. Guests still get the same 100% local, no-login experience (decided 2 Dec) |
| Resume/JD workflow | Keep the manual prompt-copy/paste workflow; optionally call Cloudflare Workers AI for Phases 1–3 after user confirmation on every request. No tailored rewrite or export |
| Interview questions | Personal questions, answers, difficulty, feedback, and preparation notes are private by default and stored with each user's interview round |
| Shared Question Bank | Sharing is optional and anonymous to the public. Only a selected question, category, and optional difficulty are submitted; moderation is required before publication |
| AI integration | Cloudflare token is server-only; requests require sign-in, per-request consent, input/output bounds, and daily app caps. No prompt/result persistence. Other providers, BYOK, OAuth, and MCP are not approved |

## Feature requirements

Sixteen modules. The table below gives each one a priority and a phase; pass/fail tests for the riskiest ones are under Acceptance criteria.

| # | Module | Phase | Priority | What "Must" covers |
| --- | --- | --- | --- | --- |
| 1 | Accounts and onboarding | 1 | Must | Passwordless email sign-in, onboarding, sample data |
| 2 | Application tracker | 1 | Must | Board, table, fields, stage history, import/export; calendar view and saved views are Should |
| 3 | Job capture | 1 | Must | Manual add; extension saves from any job site; tuned readers for LinkedIn and Naukri |
| 4 | Reminders and notifications | 1 | Must | Email, in-app bell, extension pop-ups; web push Should |
| 5 | Today view and tasks | 1 | Must | Whole module |
| 12 | Settings and privacy | 1 | Must | Whole module (export and delete are legal requirements) |
| 13 | Permissions and access | 1 | Must | Whole module |
| 10 | Insights dashboard | 2 | Should | Funnel and by-source results are Must |
| 8 | Documents | 2 | Should | Whole module |
| 6 | Interviews | 3 | Should | Whole module |
| 7 | Contacts and networking | 3 | Should | Whole module |
| 9 | Offers | 3 | Could | Whole module |
| 11 | Broader AI assistant | 4 (proposed) | Could | Separate from the limited Resume Studio integration |
| 14 | Goals | 2 | Should | Weekly goal is Must (module 5); the rest Should |
| 15 | Resume & JD Studio (Phases 1–3 only) | 3 | Must | Local document/text input, review and JD prompts, one fact-gathering pass, paste-back responses, and optional confirmed Cloudflare analysis |
| 16 | Interview Question Tracker and shared Question Bank | 3 | Must | Private per-round question records; optional anonymous, rate-limited contributions; human moderation and exact duplicate detection |

If time runs short, v1 launches with every Must item; Should and Could items follow in later releases.

**Proposed Phase 4: features needing new paid services or owner approval.** Not built in v1; each item has a free stand-in until then.

| Item | Cost | Free stand-in in v1 |
| --- | --- | --- |
| Broader AI integrations (module 11) | Provider API access/usage may be paid and subscriptions do not necessarily include it | Manual prompt copy/paste; limited Cloudflare Resume Studio analysis is separately approved and bounded |
| Chrome Web Store listing | One-time developer fee | Free zip download from GitHub; installed with Chrome's "Load unpacked" (no auto-updates; Developer mode needed) |
| Own domain + Resend sending | Domain yearly fee | Reminder emails sent from your Gmail with an app password |
| Higher-volume email delivery | Transactional provider usage or a custom domain may cost money | Passwordless sign-in and reminders use owner's Gmail SMTP for low-volume testing |
| Vercel Pro, paid monitoring, paid tiers of Neon / Blob / PostHog | Monthly plans | Free plans; admin status page instead of alert emails |

### 1. Accounts and onboarding

- **Guest mode (default):** start instantly with no account. Data is stored in this browser (IndexedDB) and works offline. A small banner says "Your data is only in this browser. Sign in to back it up and get email reminders."
- **Passwordless email sign-in (optional):** the user enters an email and receives a one-time link. The first verified link creates their private account; sync works across devices. No password, Google OAuth client, or inbox access is needed. On first sign-in the guest data is shown in a preview and merged into the account
- Guests get the in-app bell and browser pop-ups while the app is open; the extension saves jobs into the browser copy. Gmail emails and alerts while the app is closed need sign-in, because those reminders run on the server
- Guests who haven't backed up or signed in for 30 days get a reminder to do one or the other
- Onboarding asks: target role, weekly application goal, currency (INR in LPA, USD, EUR, GBP), timezone, daily digest time; then "Load sample data" or "Add first job"
- **Sample data:** every sample record is tagged as sample; dates are relative to today so every badge state shows; "Remove sample data" deletes only sample records; loading twice creates no duplicates; the button also sits in empty states

### 2. Application tracker

- Three views of the same data: **Kanban board** (drag cards between stages), **Table** (sortable, filterable, inline edit) and **Calendar** (deadlines, interviews, follow-ups)
- Fields: company, role, job URL, location type (Remote / Hybrid / On-site), city, source, deadline, date applied, status, priority (1–3 stars), excitement, resume version, cover letter, contact, salary range, expected CTC, offered CTC, notice period, referral (Y/N + name), tags, notes, Next Action
- Statuses: Wishlist → Applied → Screening → Interviewing → Offer → Accepted, plus Rejected, Withdrawn, Ghosted; users can rename or add stages
- **Stage history** logged automatically with timestamps on every status change
- Auto-calculated: days left to apply, days since applied, next follow-up date, days in current stage
- Colour alerts: deadline ≤ 3 days = red, follow-up due = orange, no reply after 21 days = suggest Ghosted
- Search, filter by any field, saved views, bulk edit, archive
- Duplicate warning when the same company + role is added twice
- **Import** CSV / Google Sheets export with column mapping; **export** CSV and JSON

**Validation and import rules**

- Required: company and role; every other field optional
- Salary minimum ≤ maximum; applied date can't be in the future; all dates must be valid
- Any stage can move to any other; every move is logged
- CSV import: preview the first 10 rows, map columns, and choose the date format (DD/MM/YYYY by default for INR users, MM/DD/YYYY for USD)
- Accepts UTF-8 and Excel CSV, up to 5,000 rows or 5 MB; bad rows are skipped and listed in a downloadable error report; duplicates are flagged, not imported twice

**Board, list and form details**

- Board: drag with mouse, touch or keyboard only; reorder cards within a column; sort Manual / Newest / Oldest; card count and a one-line description under each stage (e.g. Follow-up: "Pinged recruiter or referral")
- Optional **Follow-up stage** on the board, switched on in Settings, alongside the automatic follow-up reminders
- Top bar figures: total, applied, interviews, offers, rejected, interview rate
- Extra fields: employment type (full-time, part-time, contract, internship); salary also as free text in any currency (e.g. "₹25–30 LPA or $150–180K")
- **Source detected from the link** for 20+ platforms: LinkedIn, Naukri, Indeed, Foundit, Instahyre, Cutshort, Hirist, Internshala, Wellfound, Glassdoor, Greenhouse, Lever, Workday, Ashby, SmartRecruiters, iCIMS, Taleo, BambooHR, Zoho Recruit, Freshteam; each shows its icon and an "Open LinkedIn posting"-style button; other links count as Company site
- **Stale** badge when an application has no activity for 14 days (separate from the 21-day Ghosted suggestion)
- Filters: status, priority, work mode, employment type, source, resume, follow-up due, applied-date range, time-range presets
- **Activity timeline** on each job: every change, note, reminder and interview, not only stages
- Interview rounds can be added straight from the Add job form
- Undo for 5 seconds after any delete or move; long titles are shortened cleanly, never breaking the layout
- Keyboard shortcuts: N new job, / search, ? list of shortcuts

**Card, edit and layout details** (added 2 Dec after comparing with a localhost tracker prompt)

- **Card shows:** company, role, **resume tag** (e.g. "SDE\_Resume\_v3"), **days since applied** ("Applied 7 d ago"), source icon, a **clickable link icon** that opens the posting in a new tab, and the next-reminder badge
- **Status accent:** each card has a 4 px left border in its stage colour, matching the column's top strip
- **Columns scroll independently:** the board has a fixed height and each column scrolls on its own, so a long Applied column never pushes the page
- **Date applied** is set automatically when a job is created in Applied or moved out of Wishlist, and can be edited
- **Edit any field:** in the job detail panel (all fields, with the same validation as Add job); quick inline edit of company and role by clicking them on the card; Enter saves, Esc cancels
- **Delete** asks for confirmation in an in-app dialog, then still offers 5-second Undo

### 3. Job capture

- **Works on any job site.** The extension's universal reader fills the form from, in order: the page's structured job data (schema.org JobPosting); the page's title and description tags; text the user highlights (right-click → "Use as role / company / salary")
- **Tuned readers** for LinkedIn and Naukri at launch give better results there; more sites can be added later without changing the rest
- The save form always opens for review, so anything the reader missed is typed in before saving
- **Paste a link (web app):** the server tries the same structured-data reader; sites that need a login or block automated reading (LinkedIn) show "Use the extension or fill in by hand"
- **Manual add:** quick form; only company and role are required
- Extension shows if a job is already saved, and its status
- Each tuned reader has an automated test against a saved sample page; a failed read falls back to the universal reader

### 4. Reminders and notifications

- Default rules (editable per user): follow-up at +7 and +14 days after applying; deadline at –3 and –1 days; interview at –24 h and –1 h; thank-you note on interview day; Ghosted suggestion at +21 days
- Custom reminder on any application, contact or task
- Channels: **email to the user's Gmail**, **Chrome extension pop-up**, in-app bell; each channel on/off per reminder type
- Daily digest email at the user's chosen time: today's follow-ups, deadlines and interviews
- Every reminder can be marked done, snoozed (1 day, 3 days, 1 week) or opened straight to its application

* **Follow-ups page:** grouped as overdue, due today, upcoming and completed, with complete, reschedule, edit, open job and delete
* Notifications have read and dismissed states

### 5. Today view and tasks

- One page answering "what do I do today?": overdue and due follow-ups, deadlines this week, upcoming interviews, open tasks
- Tasks with due dates attached to an application, e.g. "Update CV", "Send portfolio"
- Weekly goal progress bar (same data as the insights dashboard)

* Dashboard widgets: recent activity, priority applications, and a getting-started guide when there is no data yet

### 6. Interviews

- Log each round: type (HR, programming/coding, technical, system design, managerial, behavioural, final, other), date and time, interviewer, mode (video, phone, on-site), meeting link
- For every round, add, edit, and delete questions asked; store the category, answer, difficulty (easy / medium / hard), feedback, and preparation notes
- Questions, answers, feedback, and notes are private to the owner by default and sync only with that owner's account
- Sharing is a separate, deliberate action on one question. It never includes the answer, feedback, preparation notes, employer, role, interviewer, or identity
- "Add to Google Calendar" link and .ics download for every interview

* Result and feedback for each round, and next-round tracking
* Interviews also shown on their own calendar view

**Interview Question Bank**

- A dedicated page searches the user's private questions and displays approved shared questions
- Personal records stay private. A contribution requires sign-in, explicit anonymous-sharing consent, and submits only the question, category, and optional difficulty
- Every contribution remains pending until human moderation. Public responses omit the contributor and moderation data
- Exact duplicates are detected using normalized question text; candidate questions containing likely emails, phone numbers, or URLs are flagged for additional review
- Contributors must remove identifying and confidential details. Pattern checks are advisory only; moderators must review before publishing. No paid AI or automated AI moderation is used
- Moderators are restricted to an explicit server-side email allowlist. Submissions are rate-limited; account deletion removes that account's contributions

### 7. Contacts and networking

- Contact list linked to companies and applications: name, role, email, LinkedIn URL, how we met, last contacted
- Referral tracking: asked, agreed, submitted
- Reminder to reconnect after N days of no contact

* **Companies page:** a light company list with industry, location, research notes, links and the number of applications at each

### 8. Documents

- Upload resume and cover letter versions (PDF, DOCX) with a label, e.g. "Frontend v3"
- Link the exact version sent to each application
- Response rate shown per resume version

* **Resume library:** each version has a target role, skills focus, a "preferred" marker and a usage count; the resume field on a job is a dropdown you can also type into

**Resume & JD Studio (Phases 1–3 only)**

- Accept resume text by paste or local PDF, DOCX, TXT, or Markdown upload (maximum 5 MB); parse files in the browser and do not persist input by default
- Accept a pasted job description, a link, or both. The app does not fetch job links; link-only analysis must say page content is unverified
- Generate structured prompts from `Prompt_Resume_JD.md` for Phase 1 resume review, Phase 2 single consolidated missing-facts template, and Phase 3 JD analysis/gap table
- Let the user copy a prompt to an external tool they choose and paste the response back. No provider API call, OAuth, key collection, or automatic sending occurs
- Clearly warn that copying sends resume/JD content to the user's chosen external provider; the user decides whether the provider's privacy and billing terms are acceptable
- Provide synthetic sample data and visibly label sample responses as illustrative
- Phase 4 resume rewriting and Phase 5 PDF/DOCX export are excluded from this delivery pending future approval and an AI/cost decision

### 9. Offers

- Side-by-side comparison: base, bonus, stock, total CTC, benefits, notice period, joining date, location, work mode, offer deadline
- Offer deadline reminder

### 10. Insights dashboard

- Funnel: Applied → Screening → Interview → Offer counts and conversion rates
- Response and interview rate by source, by resume version, by role type
- Applications per week vs goal; activity heatmap
- Average days to first response; average time in each stage
- Status breakdown chart (like the reference dashboard)

* Also: success rate (offers ÷ applications), average days since applying, outcome breakdown, results by role type, and interview rate by resume and by source

### 11. Broader AI assistant (proposed Phase 4; not included in the approved Resume Studio integration)

- **Job parser:** URL or text → structured fields (module 3)
- **Resume match:** score 0–100 of resume vs job description, matched and missing keywords, suggested bullet rewrites
- **Writing help:** cover letter, follow-up email, thank-you note, referral request, withdrawal note, salary negotiation email; in the user's tone, editable before copying or sending
- **Interview prep:** likely questions from the job description and company, model answer outlines, mock interview chat with feedback
- **Weekly coach:** a summary of the week, what's working (best source, best resume), and next week's suggested focus
- **Offer advisor:** pros and cons of each offer against the user's stated priorities
- **Ask your tracker:** chat in plain language, e.g. "Which applications need a follow-up?" or "How many fintech roles did I apply to?"
- Per-user daily AI usage limit to control cost; AI output always shown as a draft, never sent automatically

**Approved limited integration:** Resume & JD Studio may call Cloudflare Workers AI for Phases 1–3 only. Each request requires a signed-in user and explicit confirmation; only phase-relevant input is sent through the server, credentials stay server-side, and source/response text is not logged or persisted. Existing manual prompt copy/paste remains available. The feature is capped at three requests per user and ten total per 24 hours, with bounded input and output.

**Still deferred:** broad AI assistant features, resume rewriting/export, user-owned API keys, provider OAuth, and MCP model access. Do not treat ChatGPT/Claude subscriptions as API access or promise zero cost based on request caps. Use Cloudflare Workers Free if zero spend is required; the provider's 10,000-Neuron daily allocation is the final free-tier limit and may change. See `AI_Integration_Recommendation.md`.

### 12. Settings and privacy

- Notification preferences, reminder rules, quiet hours (default 10 pm–8 am: no emails or pop-ups), currency, timezone, light and dark mode
- Export all my data; delete my account and all associated data

* Theme: light, dark or follow the system, remembered
* Backup: JSON export and import with a version number, a preview, and a choice to merge or replace (confirmed); CSV export
* "Clear all records" (with a backup prompt first) and a "Private by design" note explaining where data is kept
* **Offline:** installs like an app; after the first visit it opens with no internet; an "Offline" badge shows when the connection drops; signed-in changes made offline sync when back online; a new version asks before reloading

### 13. Permissions and access

The app asks for the smallest permission it needs, only when a feature needs it, and explains why on its own card before any Google or browser prompt.

| Access | When it's asked | What the user sees | Google review needed |
| --- | --- | --- | --- |
| Email sign-in | Only when the user chooses to sign in (guests skip it) | The user enters an email and receives a single-use link; the app never reads their inbox | No Google OAuth permission |
| Reminder emails | Setup step: "Email me reminders" toggle | Emails are sent through the configured Gmail SMTP account; one-click unsubscribe in every email | No Gmail inbox permission |
| Web pop-up notifications | After setup, on a "Turn on alerts" card; browser prompt only after the click | "Not now" waits 7 days before asking again; if blocked, steps to unblock per browser; iPhone shows an "Add to Home Screen" guide first | No |
| Chrome extension | At install: notifications, alarms, storage, current tab | Job sites (LinkedIn, Naukri, Indeed…) asked one at a time on first save; extension linked by approving it in the web app | No |
| Send from my Gmail (gmail.send) | Optional, first time the user sends a follow-up from the app | Google consent screen: send only, no reading | Yes, sensitive scope: ships after approval |
| Google Calendar auto-sync | Optional switch in Settings | Google consent screen for calendar events | Yes, sensitive scope: ships after approval |

- "Add to Google Calendar" links need no permission and work from day one
- The app never asks to read the inbox: that is a restricted Gmail scope needing a paid security assessment
- **Settings → Connected access** lists every permission granted, with its date and a Revoke or Turn off button

### 14. Goals

- **My Goals** panel: target role, target salary, work preference (remote, hybrid, on-site), weekly application goal
- A goals checklist (e.g. "Get 2 referrals this month") with % done, shown on the dashboard and in Insights

### Out of scope for v1

- Reading the user's Gmail inbox to update statuses automatically: Google treats inbox-reading access as restricted and requires a security review first; planned for v2
- Auto-applying to jobs

## Acceptance criteria

Each row is a pass/fail test. Date-based reminders (follow-ups, deadlines) fire at the user's reminder time (default 9:00 local) on the due day; time-based ones (interviews) fire at the exact offset.

| ID | Given | When | Then |
| --- | --- | --- | --- |
| R1 | An application marked Applied on 1 Dec, email reminders on | 8 Dec arrives | One follow-up email arrives between 9:00 and 9:30 user local time |
| R2 | A follow-up is scheduled for 8 Dec | The status moves to Interviewing on 5 Dec | The follow-up is cancelled; no email is sent |
| R3 | An interview at 15:00 | 14:00 arrives | Extension pop-up within 5 min; email within 30 min |
| R4 | Quiet hours 22:00–08:00 | A reminder falls due at 23:00 | It is delivered at 08:00 |
| R5 | A due reminder | The scheduler runs twice for it | Exactly one email is sent |
| R6 | Pending reminders exist | The user changes timezone | Each reminder moves to the same local time in the new zone |
| R7 | A reminder is snoozed 3 days | 3 days pass | It returns at the reminder time; snoozing past a deadline shows a warning |
| R8 | A reminder email | The user clicks Unsubscribe | Email reminders turn off; bell and pop-ups are unchanged |
| J1 | The extension on a LinkedIn job page | The user clicks Save job | Company, role, location and link fill within 3 s; the job lands in Wishlist |
| J2 | A job is already saved | The user saves the same link again | "Already saved: Applied" shows; no duplicate is created |
| J3 | A LinkedIn link pasted in the web app | The server can't read it | Message to use the extension; manual form opens with the link filled |
| I1 | A CSV of 100 rows, 3 with bad dates | The user imports it | 97 rows imported; the 3 appear in the error report |
| I2 | Date format set to DD/MM/YYYY | A cell says 05/03/2026 | It is saved as 5 March 2026 |
| S1 | User B is signed in | B requests user A's application by ID | 404; nothing of A's is returned |
| P1 | Browser notifications blocked | A reminder falls due | Email and bell still work; Settings shows "Blocked" with unblock steps |
| P2 | The "Turn on alerts" card | The user clicks Not now | The card doesn't return for 7 days |
| D1 | A user with jobs and uploaded files | The user deletes their account | All rows and files are removed; signing in again starts a fresh account |
| G1 | A guest with 18 applications | They verify their email for the first time | A preview shows 18; after confirming, all 18 are in the account once, and appear on a second device |
| O1 | The app was opened once before | It is opened with no internet and a job is added | It loads, shows "Offline", saves the job; a signed-in user's job syncs when back online |
| SD1 | Sample data loaded plus 2 real jobs | "Remove sample data" is clicked | Only sample records are removed; the 2 real jobs remain. Loading sample data twice never duplicates |
| L1 | The Add job form | A naukri.com, greenhouse.io or lever.co link is pasted | Source fills as Naukri, Greenhouse or Lever with its icon |
| K1 | Keyboard only on the board | A card is focused, Space pressed, arrow right, Space | The card moves one stage right and the move is announced to screen readers |
| A1 | A Wishlist job with no applied date | It is dragged to Applied | Applied date is set to today and can be edited |
| E1 | Job detail panel open | Company is cleared and Save pressed | Save is blocked with "Company is required"; nothing changes |
| C1 | A job applied 7 days ago, resume "SDE\_Resume\_v3", with a link | The board loads | Card shows the resume tag, "Applied 7 d ago", a link icon opening the posting in a new tab, and a left border in its stage colour |
| X1 | A job on the board | Delete is confirmed | Job disappears; Undo within 5 s brings it back unchanged |
| RS1 | A user selects PDF, DOCX, TXT, or Markdown resume ≤ 5 MB | The user chooses a file | Text is extracted in-browser; no resume file or text is sent to Job Tracker APIs or persisted |
| RS2 | A user enters resume text and a JD | They create a Phase 1 prompt | The prompt includes the source text, contradiction checks, and anti-invention instructions |
| RS3 | Phase 1 response is present | The user advances | Phase 2 produces one consolidated missing-facts template; no serial question loop is started |
| RS4 | Phase 2 answers and JD text or a link are present | The user creates a Phase 3 prompt | It requests role type, must-have/nice-to-have, exact keywords, and a match/gap table; link-only content is marked unverified |
| RS5 | No provider is configured | A user runs the Studio | No external AI network call occurs; the user explicitly copies prompts and pastes responses |
| IQ1 | An interview round exists | The user records a question | Category, question, answer, difficulty, feedback, and preparation notes save to that user's private round |
| IQ2 | A question has been recorded | The owner edits or deletes it | Only the owner's local/cloud interview record changes; undo is offered for deletion |
| IQ3 | A personal question exists | The owner opens the Question Bank | The question is visible only in the owner's private list and is not copied to the shared bank |
| QB1 | A user chooses one personal question and confirms anonymous sharing | The contribution is submitted | Only question, category, and optional difficulty are submitted; answer, notes, employer, role, interviewer, and display identity are excluded |
| QB2 | A contribution is submitted | Before a moderator approves it | It remains pending and is invisible to public bank reads |
| QB3 | An equivalent normalized question already exists | A duplicate is submitted | No second row is created and the user receives a duplicate/in-review response |
| QB4 | A question contains an email, phone pattern, or URL | It is submitted | It is flagged for moderator review and is never published automatically |
| QB5 | A non-moderator requests the moderation API | They try to read or change the queue | The API returns 401/403/503 and does not reveal pending contributions |
| QB6 | A moderator approves a safe pending question | Public bank data is fetched | The question appears without submitter identity, answer, private notes, or moderation metadata |
| QB7 | A user deletes their account | Contributions exist | The user's contribution records are removed by cascade; public copies are removed too |

## Application lifecycle

&#91;embedded content: application lifecycle · 6 stages, 3 end states, 4 reminder points\]

Every status change is logged to stage history. Reminders are created automatically on entering a stage and cancelled when the application moves on.

## Architecture

&#91;embedded content: system architecture · web app, extension, Vercel, services\]

The free Vercel plan runs scheduled jobs only once a day ([Vercel docs](https://vercel.com/docs/cron-jobs/usage-and-pricing)). So Vercel Cron sends the daily digest, and a GitHub Actions workflow calls the reminder engine every 15 minutes for timely alerts. The extension checks for due alerts itself and shows Chrome pop-ups.

| Layer | Choice | Why |
| --- | --- | --- |
| Framework | Next.js (App Router, TypeScript) | One codebase for pages and API; deploys natively on Vercel |
| UI | Tailwind CSS + shadcn/ui, dnd-kit for drag and drop, Recharts for charts | Fast to build, accessible, light and dark mode |
| Database | Neon Postgres + Prisma | Free tier, one-click on Vercel Marketplace |
| Auth | Auth.js passwordless email link | First verified email sign-in creates a distinct user account |
| Files | Vercel Blob | Resume and cover letter uploads |
| Email | Nodemailer + Gmail SMTP | Low-volume sign-in and reminders from the owner's Gmail app password; a transactional sender can be evaluated if usage grows |
| Resume/JD processing | Browser-only file extraction + prompt builder; optional authenticated Cloudflare Workers AI route | Manual mode stays local; confirmed AI calls use the server-only token, and content is not persisted |
| Shared Question Bank | Prisma/Postgres, approved-only public reads | User submissions require sign-in, explicit consent, deterministic duplicate checks, rate limits, and human moderation |
| AI integration | Limited Cloudflare Workers AI analysis in Resume Studio Phases 1–3 | Other OAuth/API/MCP integrations are deferred; no assumption of subscription API entitlements |
| Scheduling | Vercel Cron (daily) + GitHub Actions (every 15 min) | Works on the free Vercel plan |
| Extension | Chrome Manifest V3: content script, chrome.alarms, chrome.notifications | Save jobs from any site; pop-up alerts |
| Local data | IndexedDB via Dexie | Guest mode, instant UI, offline use |
| Offline | Service worker (Serwist, a Workbox-based library for Next.js) | Installable app that opens with no internet |

## Reminder engine design

Reminders target 15 minutes' lateness at most and never more than 30, are sent exactly once, and survive a missed scheduler run.

- **Time:** all times stored in UTC; each user has an IANA timezone (e.g. Asia/Kolkata). A date-based reminder is computed as the user's local reminder time on the due day, converted to UTC, and recomputed if the user changes timezone or reminder time
- **Creation:** entering a stage creates its reminders from the user's rules; leaving the stage cancels that application's pending reminders
- **Quiet hours:** a reminder due inside quiet hours is moved to the end of them
- **Run:** `POST /api/cron/reminders` with the `CRON_SECRET` header. Picks up to 200 due reminders per run, locks them in the database so two runs can't take the same row, and marks each `sending` → `sent` with a timestamp. The reminder ID is the email's idempotency key
- **Failures:** a failed send retries on the next 3 runs, then is marked `failed` and shown in the bell
- **Channels:** email via Gmail (Resend in Phase 4); web push via VAPID keys; the extension checks `GET /api/reminders/due` every 5 minutes and marks a pop-up shown so it never repeats
- **Schedulers:** GitHub Actions every 15 minutes (main); Vercel Cron daily for the digest and a catch-up sweep. GitHub can delay scheduled runs and pauses them after 60 days without commits to the repo, so each run records a heartbeat, and the admin status page turns red if no run happens for 45 minutes. A free external scheduler (e.g. cron-job.org) can serve as backup

## API and extension sign-in

Next.js route handlers return JSON. Every route needs the user's session or extension key and only touches that user's rows.

| Area | Endpoints |
| --- | --- |
| Applications | `GET/POST /api/applications`, `GET/PATCH/DELETE /api/applications/:id`, `POST /api/applications/import`, `GET /api/applications/export` |
| Job capture | `POST /api/jobs/parse-url`, `POST /api/jobs/save` (extension) |
| Interviews, contacts, tasks, offers | `GET/POST /api/<area>`, `PATCH/DELETE /api/<area>/:id` |
| Question Bank | `GET /api/question-bank` returns approved, anonymous questions only; `POST /api/question-bank` submits a consented contribution for moderation |
| Question moderation | `GET/POST /api/question-bank/moderation`, moderator email allowlist only; approve, reject, or remove |
| Documents | `POST /api/documents` (upload), `GET /api/documents/:id/download` (short-lived signed link) |
| Reminders | `GET /api/reminders?status=due`, `PATCH /api/reminders/:id` (done, snooze) |
| Insights | `GET /api/insights?from=&to=` |
| Notifications | `POST/DELETE /api/push/subscription` |
| Extension | `POST /api/extension/link`, `DELETE /api/extension/keys/:id` |
| Scheduled jobs | `POST /api/cron/reminders`, `POST /api/cron/digest` (need `CRON_SECRET`) |
| Account | `GET /api/account/export`, `DELETE /api/account` |

**Connecting the extension:** the user clicks Connect in the extension → the web app opens an approval page → on approval it creates a random key, stores only its hash, and passes the key to the extension, which keeps it in Chrome storage. The key is sent with each request, can be revoked in Connected access, and expires after 90 days unused.

**Rate limits per user:** 120 requests a minute overall; 30 link reads an hour; 5 imports an hour. Over the limit returns 429 with a retry time.

## Guest mode and sync

The app always reads and writes a local copy first, so it is fast and works offline; signing in adds a cloud copy that the two keep in step.

- **Local store:** IndexedDB (via Dexie) holds every record with an ID, `updatedAt` and a `deleted` flag. Guests use only this
- **Sign-in merge:** on first sign-in the app shows "Found 18 applications in this browser. Add them to your account?" and uploads them; records already in the account are matched by ID so nothing is duplicated
- **Sync:** every change is queued locally and sent to `POST /api/sync` when online; the server returns changes since the last sync. If the same record changed in two places, the newer `updatedAt` wins and the older version is kept in the activity timeline
- **Reminders:** for guests, the app works out due reminders in the browser and shows the bell and pop-ups while it is open. For signed-in users the server's reminder engine does it, so Gmail emails and pop-ups also arrive while the app is closed
- **Offline:** a service worker caches the app; the "Offline" badge appears when the connection drops; queued changes sync on reconnect; a new version asks "Reload to update?" instead of reloading by itself
- **Data is tied to the site address:** guest data on the vercel.app address doesn't appear on any other address or browser; signing in or JSON export moves it

## Data model

Cloud records are user-scoped in Postgres and mirrored in IndexedDB for local-first use. Shared approved questions are a separate public-read resource; personal data never joins that public payload.

| Table | Key fields | Links to |
| --- | --- | --- |
| User | email, name, currency, timezone, dateFormat, weeklyGoal, reminderTime, digestTime, quietStart, quietEnd | everything |
| Company | name, website, notes | User, Application, Contact |
| Application | companyId, role, url, locationType, city, source, deadline, appliedAt, stageId, priority, salaryMin/Max, expectedCtc, offeredCtc, noticePeriod, referral, tags\[\], notes, nextAction, archivedAt | User, Company, StageConfig, Document, Contact |
| StageConfig | name, order, kind (active / won / closed), colour; seeded with the 9 default stages | User |
| StageEvent | applicationId, fromStageId, toStageId, changedAt | Application |
| Interview | applicationId, round, startsAt, mode, interviewer, notes, selfRating, outcome, nextRound, questions[] | Application |
| InterviewQuestion (private nested value) | id, category, question, answer, difficulty, feedback, prepNotes, askedAt | Interview |
| InterviewQuestionContribution | question, category, difficulty, normalizedHash, status, flaggedForReview, submittedById, submittedAt, moderatedAt, moderatedBy | User (internal only) |
| Contact | companyId, name, role, email, linkedinUrl, howMet, lastContactedAt, referralStatus | User, Company, Application |
| Document | kind (resume / cover letter), label, blobPath (private), size, uploadedAt | User, Application |
| Task | applicationId?, title, dueAt, doneAt | User, Application |
| ReminderRule | type, offsetDays or offsetMinutes, channels, enabled | User |
| Reminder | ruleId?, type, targetType, targetId, dueAt, channels, status (pending / sending / sent / done / snoozed / failed / cancelled), attempts, sentAt, shownAt | User |
| NotificationPreference | channel (email / push / extension / bell), reminderType, enabled | User |
| PushSubscription | endpoint, keys, browser, createdAt | User |
| Offer | applicationId, base, bonus, stock, totalCtc, benefits, joiningDate, deadline | Application |
| SavedView | name, viewType (board / table / calendar), filters, sort | User |
| ConsentRecord | type (email, push, extension, gmail.send, calendar, ai), status, grantedAt, revokedAt | User |
| ExtensionKey | keyHash, createdAt, lastUsedAt, revokedAt | User |
| CronRun | job, startedAt, finishedAt, processed, errors (heartbeat for monitoring) | none |
| Resume Studio AI usage counter | Existing `RateLimit` key/window/count only; no prompt, input hash, output, or AI run record |

**Added after the competitor review:** Application gains `employmentType`, `salaryText`, `isSample`, `sortOrder`, `lastActivityAt`; Interview gains `result`, `feedback`, `nextRound`, and private nested question records; Company gains `industry`, `location`, `links`; Document gains `targetRole`, `skillsFocus`, `preferred`; new **Goal** table (`title`, `target`, `progress`, `done`) and **ActivityEvent** table (`applicationId`, `kind`, `detail`, `at`) for the timeline. Interview questions sync only as part of the owning user's Interview data. `InterviewQuestionContribution` is separate and never exposes submitter identity or private answers. Every synced record carries `updatedAt` and `deleted`.

## Screens

The Today view is the home screen; the board is where most editing happens. Mock-ups use sample data.

&#91;embedded content: Today view (home) · alert permission card, stats, due list, interviews\]

The "Turn on alerts" card is the app's own explanation before the browser's permission prompt; "Not now" hides it for 7 days.

&#91;embedded content: Board view · stages as columns, cards with reminder badges\]

Badges show the next reminder on each card: red for deadlines, orange for follow-ups and decisions, blue for interviews.

**All pages**

| Page | Contents |
| --- | --- |
| Sign-in | Email input, one-time sign-in link confirmation, links to privacy policy and terms |
| Onboarding | 4 steps: target role, weekly goal, currency and date format, timezone and reminder time; then "Load sample data" or "Add first job" |
| Today (home) | Alerts card, stats, due today, upcoming interviews, weekly goal |
| Board / Table / Calendar | One data set, three views; filters and saved views |
| Application detail | Side panel: fields, stage history timeline, reminders, interviews, documents, contacts, notes |
| Interviews, Contacts, Documents, Offers | List plus detail for each |
| Resume & JD Studio | Local PDF/DOCX/TXT/Markdown extraction, paste/link input, phases 1–3 prompt generation, external-response paste-back, synthetic demo, privacy notice |
| Interview tracker | Round management plus private per-question answer, difficulty, feedback and prep fields |
| Interview Question Bank | Private question search, approved anonymous shared questions, explicit contribution flow and moderator-only review queue |
| Insights | Funnel, results by source and resume, weekly progress, heatmap |
| Settings | Profile, reminders and quiet hours, notifications, Connected access, import/export, delete account |
| Extension pop-up | Connect, Save job, already-saved status, due alerts |
| Help and feedback | FAQ, how to unblock notifications, feedback form |
| Privacy policy and terms | Public pages |

Every list has an empty state that says what to do next, e.g. "No jobs yet: add one, install the extension, or load sample data."

## Non-functional requirements

| Area | Requirement |
| --- | --- |
| Security | Every API route checks the session or extension key; data scoped by userId; cron routes need a secret; per-user rate limits |
| Privacy | No data shared or sold; full export and account deletion; analytics carry no application content |
| Files | Resume Studio parses PDF/DOCX/TXT/Markdown locally in the browser, up to 5 MB, and does not persist it. Resume library documents remain private and use short-lived signed links |
| Question privacy | Interview questions/answers are private by default. Shared contributions are opt-in, anonymous in public views, pending moderation, and never contain personal answers or notes |
| Shared-bank safety | Exact normalized duplicate detection; per-user submission limits; PII heuristics; manual moderation; no automatic publication; no AI moderation |
| AI privacy and cost | Cloudflare receives only phase-relevant text after explicit confirmation; server-only token; no prompt/result logging or persistence; manual mode remains |
| Performance | Pages load in under 2 s on 4G; board handles 1,000+ applications |
| Mobile | Fully responsive; installable as a PWA on phones |
| Accessibility | Keyboard navigation for the board and table; WCAG AA contrast in light and dark mode |
| Cost control | Three AI requests per user and ten total per 24 hours; Cloudflare Workers Free daily Neuron cap remains authoritative; never enable paid billing when zero cost is required |
| Reliability | Reminders sent exactly once, at most 30 minutes late; a missed run is caught up on the next |
| Email delivery | v1 sends from your Gmail; failed sends shown on the admin status page. Phase 4: own domain with SPF, DKIM and DMARC |
| Monitoring | Admin status page: last reminder run, failed sends, recent errors; turns red if no run for 45 minutes |
| Backups | Neon point-in-time restore; a weekly database export kept for 30 days |

## Testing and QA plan

Every pull request runs lint, type checking, unit tests, API/security checks, and Playwright end-to-end tests in GitHub Actions. Playwright HTML reports and traces are uploaded as workflow artifacts. Production database credentials are not used in CI.

- **Unit tests (Vitest):** reminder scheduling, timezone and quiet-hour maths, CSV parsing, application validation, resume prompt phases/file boundaries, question validation, PII flags, normalized duplicate hashing, and saved job-site reader fixtures
- **API/security tests:** auth-required routes fail closed, user-owned record isolation, only approved question fields are public, moderation allowlist checks, consent requirement, duplicate conflict, rate limits, payload limits, and no private question answer/notes in a share request
- **End-to-end tests (Playwright + TypeScript):** existing tracker flows, search/import/export, reminders/settings/offline, resume upload/paste and Phase 1–3 external prompt/paste-back workflow, interview round/question CRUD, private bank, explicit anonymous submission, moderator states where credentials are provided
- **Boundary/negative tests:** empty/unsupported/oversize files, missing JD link/text, malformed external response, unsupported categories, too-short/too-long questions, missing consent, unapproved contributions, unauthorized moderation, and prompt/source injection
- **Pipeline:** `.github/workflows/jobtracker-ci.yml` runs on pushes and pull requests touching JobTracker. It installs Chromium, runs lint/typecheck/unit/e2e, and uploads reports. The current workflow has no database integration job; authenticated real-database checks require a separately configured isolated test database and moderator test account
- **Quality bars:** all acceptance criteria pass; no serious axe accessibility findings; responsive mobile check; no app-initiated AI network call in Phase 1–3 paths
- **Manual check** of each milestone against the test matrix

| Dimension | Covered |
| --- | --- |
| Desktop browsers | Chrome, Edge, Firefox, Safari (latest) |
| Phones | Android Chrome; iPhone Safari and iPhone Home Screen app |
| Notification permission | Not asked yet, allowed, blocked |
| Job sites | LinkedIn, Naukri, Indeed, Wellfound, Glassdoor, 3 company career pages |
| Timezones | Asia/Kolkata; America/New\_York across a daylight-saving change; Europe/London |
| Data size | New user (0 jobs), typical (50), heavy (1,000+) |

## Launch and compliance checklist

- [ ] Gmail app password set up for low-volume sign-in and reminder emails
- [ ] Privacy policy and terms pages live, issued by Job Tracker By Madhavi (the Chrome Web Store requires a privacy policy link)
- [ ] Sign-up consent notice that meets India's DPDP Act 2023 (purpose stated, easy withdrawal and deletion), and GDPR for EU users
- [ ] `AUTH_SECRET` and a reachable hosted PostgreSQL database configured for cloud accounts
- [ ] Extension zip published free on GitHub releases, with install steps (Load unpacked); Web Store listing in Phase 4
- [ ] Free-plan limits checked against expected users: Vercel Hobby (personal, non-commercial use), Neon, Gmail daily sending limit, Vercel Blob, PostHog, Sentry; upgrade point written down
- [ ] Admin status page live: reminder heartbeat, failed sends, recent errors
- [ ] Backups confirmed by a test restore

## Delivery plan

The existing v1 milestones remain the delivery structure. This change completes the Resume & JD Studio Phases 1–3, adds the approved limited Cloudflare AI option, private interview-question tracking, the moderated shared bank, and CI automation. Broader AI Phase 4 work remains deferred.

1. **Foundation:** Next.js app, database, sign-in, onboarding, settings
2. **Tracker:** Kanban, table and calendar views; fields, stage history, import/export, Today view, tasks
3. **Reminders:** reminder engine, Gmail emails, daily digest, in-app bell; Chrome extension (save job + pop-ups)
4. **Depth + insights:** interviews and question records, contacts, documents, offers, insights dashboard, Resume & JD Studio Phases 1–3, and Question Bank
5. **AI:** approved Cloudflare analysis for Resume Studio Phases 1–3 only; broader AI features remain proposed

**Deployment steps**

1. Push the code to a GitHub repository
2. Import the repo into Vercel as a new project
3. Add a Postgres database (Neon via Vercel Marketplace) and Vercel Blob storage
4. Set only the environment variables needed for enabled features: `DATABASE_URL`, `AUTH_SECRET`, `GMAIL_USER`, `GMAIL_APP_PASSWORD`, `QUESTION_BANK_MODERATOR_EMAILS`, applicable storage/notification variables, and `CRON_SECRET`. For the approved AI option only, set `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` server-side; keep Cloudflare on Workers Free if zero spend is required.
5. The JobTracker CI workflow runs automated validation. Configure any production reminder schedule separately with its own secret after deployment; do not mix it with CI.
6. Publish the Chrome extension as a free zip on GitHub releases, installed with Load unpacked

## Open questions for you

These need your decision before or during the build; my default is in brackets.

All answered on 2 Dec (see Decisions): success targets kept as proposed; any job site supported; reminders at 9:00 with quiet hours 10 pm–8 am; no alert email (admin status page instead); legal pages issued by Job Tracker By Madhavi; the Web Store listing and every other paid item moved to proposed Phase 4.

## Appendix A: What the references already do well

| Reference | Strengths to keep |
| --- | --- |
| Notion tracker | A Next Action column (Prepare interview, Follow up, Send email); salary, contact and reference links; summary row (count, date range, max salary) |
| Google Sheets tracker | Coloured status dropdowns; "days left to apply" countdown that turns red at 3 days or fewer; a Reason column; a dashboard with total applied and a status bar chart |

## Appendix B: Gaps in the references

The biggest gap: neither reminds you to follow up after applying, the step job seekers miss most.

1. **No follow-up date.** The countdown covers the apply deadline only. A common rule is to follow up 1 week after applying, then again at 2 weeks if there is no reply.
2. **No stage history.** You see the current status, but not when it changed or how long it sat at each stage.
3. **No resume version.** You can't tell which CV got replies.
4. **No source.** You can't tell whether LinkedIn, Naukri, referrals or company sites work best.
5. **Counts, not conversion.** The dashboard counts statuses but shows no Applied → Interview → Offer rates.

## Appendix C: What the market offers

Most leading trackers are built around the same three things: a stage pipeline, follow-up reminders and progress analytics.

| Tool | Standout idea worth borrowing |
| --- | --- |
| [Teal](https://help.tealhq.com/en/articles/14435727-how-to-track-your-job-applications) | CRM-style tracking with statuses, notes, contacts and follow-up reminders; Chrome extension to save jobs |
| [Huntr](https://huntr.co/product/job-tracker) | Visual Kanban pipeline, interview schedules, tailored resumes per job |
| [Simplify](https://editorialge.com/job-search-trackers-applications/) | Tracker paired with one-click application autofill |
| [Careerflow](https://www.careerflow.ai/automated-reminders) | Reminders by type: message, thank-you note, check-in or custom task |
| [Enhancv](https://enhancv.com/uk/features/job-application-tracker/) | Shows which CV was sent for each job, with a due date for every follow-up |
| [ApplyWave](https://applywave.app/features/job-tracker) | Drag-and-drop stages (Saved, Applied, Interview, Offer, Rejected) plus pattern analytics |
