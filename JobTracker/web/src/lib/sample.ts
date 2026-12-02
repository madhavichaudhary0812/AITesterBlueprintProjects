import type { JobTrackerDb } from "./db";
import { recordTables } from "./db";
import { dateOffset, formatShort, nowIso, timestampOffset } from "./dates";
import type {
  Application,
  Contact,
  EmploymentType,
  Goal,
  Interview,
  InterviewQuestion,
  LocationType,
  Offer,
  Priority,
  ResumeVersion,
  StageEvent,
  StageName,
  Task,
} from "./types";

/**
 * QA-focused sample records use relative dates so they stay useful whenever loaded.
 * IDs are fixed so loading twice never creates duplicates.
 */

interface SampleApp {
  company: string;
  role: string;
  locationType: LocationType;
  city: string;
  source: string;
  history: [StageName, number][];
  url?: string;
  salaryText?: string;
  resume?: string;
  nextAction?: string;
  priority?: Priority;
  industry?: string;
  referral?: string;
  offerReplyBy?: number;
  deadline?: number;
  employmentType?: EmploymentType;
  reason?: string;
}

const APPS: SampleApp[] = [
  { company: "Payoneer", role: "QA Lead", locationType: "Hybrid", city: "Gurugram", source: "LinkedIn", history: [["Wishlist", -12], ["Applied", -7]], url: "https://www.linkedin.com/jobs/search/?keywords=Payoneer%20QA%20Lead", resume: "QA Lead v2", nextAction: "Follow up with recruiter", priority: 3, industry: "Fintech" },
  { company: "EY", role: "Automation Test Lead", locationType: "Hybrid", city: "Gurugram", source: "LinkedIn", history: [["Wishlist", -22], ["Applied", -20], ["Screening", -13], ["Interviewing", -6]], salaryText: "Contact employer", resume: "QA Architect v1", nextAction: "Prepare automation architecture examples", priority: 3, industry: "Professional services" },
  { company: "Konrad", role: "QA Team Lead", locationType: "On-site", city: "Gurugram", source: "LinkedIn", history: [["Applied", -29], ["Screening", -26], ["Interviewing", -19], ["Offer", -5]], salaryText: "Contact employer", resume: "QA Lead v2", referral: "Ananya Rao", offerReplyBy: 7, nextAction: "Review the offer", priority: 2, industry: "Technology" },
  { company: "IBM", role: "Quality Engineer - Automation", locationType: "Hybrid", city: "Gurugram", source: "LinkedIn", history: [["Wishlist", -4]], deadline: 2, resume: "API QA v1", nextAction: "Tailor CV and apply", priority: 3, industry: "Technology" },
  { company: "The NineHertz", role: "Lead - QA Automation", locationType: "On-site", city: "Gurugram", source: "LinkedIn", history: [["Wishlist", -2]], url: "https://www.linkedin.com/jobs/search/?keywords=The%20NineHertz%20QA%20Automation", deadline: 10, industry: "Software services" },
  { company: "Pineswift Technologies", role: "QA Automation", locationType: "Hybrid", city: "Gurugram", source: "LinkedIn", history: [["Applied", -2]], resume: "Automation v2", industry: "Technology" },
  { company: "Meritto", role: "QA Automation", locationType: "Hybrid", city: "Gurgaon", source: "LinkedIn", history: [["Applied", -20], ["Screening", -15]], referral: "Vikram Shah", resume: "QA Architect v1", nextAction: "Follow up on screening", industry: "Education technology" },
  { company: "Ginesys", role: "QA Engineer", locationType: "On-site", city: "Gurgaon", source: "LinkedIn", history: [["Applied", -30], ["Screening", -23], ["Rejected", -12]], reason: "Role closed after team restructure", resume: "QA Architect v1", industry: "Retail technology" },
  { company: "Clinikally", role: "Lead QA Engineer", locationType: "On-site", city: "Gurugram", source: "LinkedIn", history: [["Applied", -35]], salaryText: "₹10–16 LPA", resume: "QA Lead v2", industry: "Healthcare" },
  { company: "Weekday AI", role: "QA Automation 3 / SDET3", locationType: "On-site", city: "Gurugram", source: "LinkedIn", history: [["Applied", -18], ["Screening", -12], ["Interviewing", -1]], salaryText: "₹15–70 LPA", resume: "Automation v2", nextAction: "Send thank-you note", priority: 2, industry: "Technology" },
  { company: "Sciometrix", role: "Senior QA Automation Engineer", locationType: "On-site", city: "Gurgaon", source: "LinkedIn", history: [["Applied", -8]], resume: "QA Architect v1", industry: "Healthcare technology" },
  { company: "SourcingXPress", role: "Senior QA | API Testing | Web & Mobile", locationType: "Hybrid", city: "Gurugram", source: "LinkedIn", history: [["Applied", -31], ["Screening", -27], ["Interviewing", -20], ["Offer", -2]], salaryText: "₹7–16 LPA", offerReplyBy: 13, resume: "API QA v1", industry: "Technology" },
  { company: "GSPANN Technologies, Inc", role: "QA Automation Lead — Java/Selenium", locationType: "Hybrid", city: "Gurugram", source: "LinkedIn", history: [["Applied", -24], ["Withdrawn", -10]], reason: "Not a good fit", industry: "Technology consulting" },
  { company: "Sage", role: "Sr. QA Analyst", locationType: "Remote", city: "Gurugram", source: "LinkedIn", history: [["Applied", -43], ["Ghosted", -17]], industry: "Software" },
  { company: "Syfe", role: "QA Engineer II - India", locationType: "On-site", city: "Gurugram", source: "LinkedIn", history: [["Applied", -5]], resume: "QA Architect v1", industry: "Financial technology" },
  { company: "Stryker", role: "Senior Software Engineer - Automation Testing", locationType: "Hybrid", city: "Gurugram", source: "LinkedIn", history: [["Applied", -2]], resume: "Automation v2", industry: "Medical technology" },
  { company: "Kite", role: "SDET – I (Software Development Engineer in Test)", locationType: "Hybrid", city: "Gurgaon", source: "LinkedIn", history: [["Applied", -1]], resume: "Automation v2", industry: "Technology" },
  { company: "MBSL", role: "Software Test Engineer (Manual & Automation)", locationType: "On-site", city: "Gurugram", source: "LinkedIn", history: [["Applied", 0]], resume: "API QA v1", industry: "Technology services" },
];

const appId = (i: number) => `sample-app-${String(i + 1).padStart(2, "0")}`;
const appIdByCompany = (company: string) => appId(APPS.findIndex((a) => a.company === company));
const LEGACY_SAMPLE_IDENTITIES: Record<string, { company: string; role: string }[]> = {
  "sample-app-01": [{ company: "Kestrel Pay", role: "Product Designer" }, { company: "Kestrel Pay", role: "Senior QA Automation Engineer" }],
  "sample-app-02": [{ company: "Lumen Labs", role: "Frontend Engineer" }, { company: "Lumen Labs", role: "QA Automation Architect" }],
  "sample-app-03": [{ company: "Saffron Foods", role: "HR Generalist" }, { company: "Saffron Foods", role: "QA Engineering Manager" }],
  "sample-app-04": [{ company: "Bluepeak Analytics", role: "Data Analyst" }, { company: "Bluepeak Analytics", role: "Lead QA Engineer — API & Data" }],
  "sample-app-05": [{ company: "Tarang Media", role: "UX Writer" }, { company: "Tarang Media", role: "Senior SDET — Web Automation" }],
  "sample-app-06": [{ company: "Indigo Freight", role: "Backend Developer" }, { company: "Indigo Freight", role: "Senior QA Automation Engineer" }],
  "sample-app-07": [{ company: "Orbit Health", role: "QA Engineer" }, { company: "Orbit Health", role: "QA Architect — Healthcare Platforms" }],
  "sample-app-08": [{ company: "Nimbus Retail", role: "Full Stack Developer" }, { company: "Nimbus Retail", role: "Principal QA Automation Engineer" }],
  "sample-app-09": [{ company: "Verdant Energy", role: "Product Analyst" }, { company: "Verdant Energy", role: "QA Automation Lead" }],
  "sample-app-10": [{ company: "Papercraft Studio", role: "Content Designer" }, { company: "Papercraft Studio", role: "Senior Quality Engineering Lead" }],
  "sample-app-11": [{ company: "Cobalt Cloud", role: "Senior Platform Engineer – Infrastructure Reliability & Developer Experience" }, { company: "Cobalt Cloud", role: "Quality Engineering Architect" }],
  "sample-app-12": [{ company: "Meridian Bank", role: "Business Analyst" }, { company: "Meridian Bank", role: "QA Delivery Architect" }],
  "sample-app-13": [{ company: "Quill Robotics", role: "ML Engineer" }, { company: "Quill Robotics", role: "SDET — Robotics Test Platform" }],
  "sample-app-14": [{ company: "Ferro Motors", role: "Data Engineer" }, { company: "Ferro Motors", role: "Senior Test Automation Lead" }],
  "sample-app-15": [{ company: "Halo Learning", role: "Product Designer" }, { company: "Halo Learning", role: "QA Automation Architect" }],
  "sample-app-16": [{ company: "Sundial Travel", role: "UI Designer" }, { company: "Sundial Travel", role: "Senior Mobile QA Engineer" }],
  "sample-app-17": [{ company: "Lotus Fintech", role: "Product Analyst" }, { company: "Lotus Fintech", role: "QA Automation Consultant" }],
  "sample-app-18": [{ company: "Peak Logistics", role: "Operations Analyst" }, { company: "Peak Logistics", role: "QA Program Lead" }],
};

export interface SampleData {
  applications: Application[];
  stageEvents: StageEvent[];
  interviews: Interview[];
  contacts: Contact[];
  offers: Offer[];
  resumes: ResumeVersion[];
  tasks: Task[];
  goals: Goal[];
}

export function buildSampleData(today: Date): SampleData {
  const updatedAt = nowIso();
  const base = { updatedAt, deleted: false, isSample: true };
  const ts = (days: number, hh?: number, mm?: number) => timestampOffset(today, days, hh, mm);
  const day = (days: number) => dateOffset(today, days);
  const short = (days: number) => formatShort(new Date(today.getFullYear(), today.getMonth(), today.getDate() + days));

  const applications: Application[] = [];
  const stageEvents: StageEvent[] = [];
  APPS.forEach((a, i) => {
    const id = appId(i);
    const applied = a.history.find(([s]) => s === "Applied");
    const last = a.history[a.history.length - 1];
    applications.push({
      ...base,
      id,
      company: a.company,
      role: a.role,
      url: a.url,
      locationType: a.locationType,
      city: a.city || undefined,
      source: a.source,
      employmentType: a.employmentType ?? "Full-time",
      deadline: a.deadline === undefined ? undefined : day(a.deadline),
      appliedAt: applied ? ts(applied[1]) : undefined,
      stage: last[0],
      priority: a.priority ?? 1,
      salaryText: a.salaryText,
      referral: a.referral,
      resume: a.resume,
      tags: [],
      nextAction: a.nextAction,
      industry: a.industry,
      offerReplyBy: a.offerReplyBy === undefined ? undefined : day(a.offerReplyBy),
      reason: a.reason,
      sortOrder: i,
      lastActivityAt: ts(last[1]),
    });
    a.history.forEach(([stage, offset], j) => {
      stageEvents.push({
        ...base,
        id: `${id}-stage-${j + 1}`,
        applicationId: id,
        fromStage: j === 0 ? null : a.history[j - 1][0],
        toStage: stage,
        changedAt: ts(offset),
      });
    });
  });

  const iv = (n: number, company: string, days: number, hh: number, x: Omit<Interview, keyof typeof base | "id" | "applicationId" | "startsAt">): Interview => ({
    ...base,
    id: `sample-interview-${n}`,
    applicationId: appIdByCompany(company),
    startsAt: ts(days, hh),
    ...x,
  });
  const qaQuestion = (id: string, category: InterviewQuestion["category"], question: string, answer: string, difficulty: InterviewQuestion["difficulty"], prepNotes: string): InterviewQuestion => ({
    id,
    category,
    question,
    answer,
    difficulty,
    prepNotes,
  });
  const interviews: Interview[] = [
    iv(1, "EY", 1, 15, {
      round: "Technical", mode: "Video", interviewer: "Meera Iyer", notes: "QA automation architect practice round",
      questions: [
        qaQuestion("sample-q-architecture", "System Design", "How would you design a maintainable automation strategy for a product used by several engineering teams?", "Start with risk and user journeys, then define API and UI layers, shared fixtures, reliable test data, parallel CI runs, and clear ownership. Measure escaped defects and feedback time rather than raw test count.", "Hard", "Use a real project example and explain the trade-offs you made."),
        qaQuestion("sample-q-playwright", "Technical", "How do you keep a Playwright suite reliable and fast in CI?", "Use role-based locators, isolated fixtures, deterministic test data, parallel workers, and traces for diagnosis. Keep critical smoke coverage fast; quarantine flaky tests only with an owner and a fix deadline.", "Medium", "Be ready to discuss a specific flaky-test root cause and its prevention."),
      ],
    }),
    iv(2, "Weekday AI", 2, 11, {
      round: "Manager", mode: "Video", interviewer: "Kabir Das", notes: "Quality leadership and cross-team influence",
      questions: [
        qaQuestion("sample-q-leadership", "Managerial", "How would you raise quality standards across teams without slowing delivery?", "Agree on a small set of risk-based quality gates with engineering, make reusable patterns easy to adopt, and use defect trends and cycle time to guide improvements. Coach teams instead of making QA a final approval step.", "Hard", "Describe how you influenced teams and measured adoption."),
      ],
    }),
    iv(3, "Weekday AI", -1, 11, {
      round: "HR screen", mode: "Phone", interviewer: "Riya Menon", selfRating: 4, result: "Passed", nextRound: `Manager round ${short(2)}`, notes: "Discussed senior QA experience and collaboration",
      questions: [
        qaQuestion("sample-q-experience", "Behavioural", "Tell me about a quality improvement you led across a product team.", "Use a concise situation, action, and result: explain the customer or delivery risk, how you aligned the team, and what measurable outcome changed.", "Medium", "Replace this outline with your own truthful example and metrics."),
      ],
    }),
    iv(4, "EY", -6, 16, {
      round: "HR screen", mode: "Video", interviewer: "Meera Iyer", selfRating: 5, result: "Passed", nextRound: `Technical round ${short(1)}`, notes: "Senior QA role and remote collaboration",
      questions: [
        qaQuestion("sample-q-motivation", "HR", "Why are you interested in a QA Automation Architect role?", "Connect the role to building sustainable quality practices, enabling teams with automation, and improving customer confidence. Keep the answer specific to the organization and your actual experience.", "Easy", "Personalize this answer before using it in a real interview."),
      ],
    }),
    iv(5, "SourcingXPress", -8, 10, {
      round: "Final", mode: "On-site", interviewer: "Panel of 3", selfRating: 3, result: "Offer", nextRound: "Offer received", notes: "Final QA architecture and risk review",
      questions: [
        qaQuestion("sample-q-api", "Technical", "How would you validate a critical banking API beyond its happy path?", "Cover schema and contract checks, authorization boundaries, invalid and boundary inputs, idempotency, data integrity, audit events, and resilience. Prioritize cases by transaction and customer impact.", "Hard", "Mention safe handling of sensitive test data and environment controls."),
      ],
    }),
    iv(6, "Konrad", -12, 12, {
      round: "Final", mode: "On-site", interviewer: "Head of HR", selfRating: 4, result: "Offer", nextRound: "Offer received", notes: "Quality strategy, mentoring, and team fit",
      questions: [
        qaQuestion("sample-q-risk", "Technical", "How do you build a risk-based test plan when release time is limited?", "Map critical user journeys and changed components, assess impact and likelihood, then focus testing on high-risk paths and integrations. State residual risks clearly so product and engineering can make an informed release decision.", "Medium", "Use an example where you balanced coverage, risk, and release timing."),
      ],
    }),
  ];

  const ct = (n: number, name: string, company: string, role: string, last: number, referralStatus: Contact["referralStatus"]): Contact => ({
    ...base,
    id: `sample-contact-${n}`,
    name,
    company,
    role,
    lastContactedAt: ts(last),
    referralStatus,
  });
  const contacts: Contact[] = [
    ct(1, "Ananya Rao", "Konrad", "Talent partner", -4, "Submitted"),
    ct(2, "Vikram Shah", "Meritto", "QA lead", -13, "Submitted"),
    ct(3, "Meera Iyer", "EY", "Technical recruiter", -6, "None"),
    ct(4, "Arjun Nair", "SourcingXPress", "Quality engineering director", -33, "Asked"),
    ct(5, "Sana Qureshi", "Payoneer", "QA engineering manager", -3, "Agreed"),
  ];

  const offers: Offer[] = [
    { ...base, id: "sample-offer-1", applicationId: appIdByCompany("SourcingXPress"), base: 14, bonus: 1, stock: 0, noticePeriod: "60 days", joiningDate: day(61), location: "Gurugram · Hybrid", deadline: day(13), benefits: "Health cover, annual learning budget" },
    { ...base, id: "sample-offer-2", applicationId: appIdByCompany("Konrad"), base: 29, bonus: 2.5, stock: 0, noticePeriod: "30 days", joiningDate: day(33), location: "Gurugram · On-site", deadline: day(7), benefits: "Health cover, flexible leave" },
  ];

  const rv = (n: number, label: string, targetRole: string, skillsFocus: string, preferred = false): ResumeVersion => ({
    ...base,
    id: `sample-resume-${n}`,
    label,
    targetRole,
    skillsFocus,
    preferred,
  });
  const resumes: ResumeVersion[] = [
    rv(1, "QA Architect v1", "QA Automation Architect", "Playwright, Selenium, API testing, CI/CD, quality strategy", true),
    rv(2, "Automation v2", "Senior SDET / QA Automation Lead", "Java, TypeScript, Python, framework design, test data"),
    rv(3, "QA Lead v2", "QA Engineering Manager", "Risk-based testing, mentoring, release readiness, metrics"),
    rv(4, "API QA v1", "Lead API and Data QA Engineer", "REST APIs, SQL, contracts, integration testing"),
    rv(5, "Mobile QA v1", "Senior Mobile QA Engineer", "Mobile automation, device coverage, accessibility"),
  ];

  const tasks: Task[] = [
    { ...base, id: "sample-task-1", applicationId: appIdByCompany("IBM"), title: "Update CV", detail: "Automation QA version for IBM" },
  ];

  const gl = (n: number, title: string, progress: number, target: number, unit: string): Goal => ({
    ...base,
    id: `sample-goal-${n}`,
    title,
    progress,
    target,
    unit,
    done: progress >= target,
    automatic: false,
  });
  const goals: Goal[] = [
    gl(1, "Apply to QA leadership roles this month", 2, 5, "applications"),
    gl(2, "Complete Playwright architecture practice sessions", 1, 3, "sessions"),
    gl(3, "Connect with QA leaders and hiring contacts", 2, 4, "connections"),
    gl(4, "Refresh senior QA architect resume and portfolio", 1, 1, "milestones"),
    gl(5, "Prepare measurable quality-improvement stories", 1, 3, "stories"),
  ];

  return { applications, stageEvents, interviews, contacts, offers, resumes, tasks, goals };
}

/** Updates only unchanged, older sample job listings; real or customized records are left alone. */
export async function refreshLegacySampleApplications(d: JobTrackerDb, today = new Date()): Promise<number> {
  const seeded = new Map(buildSampleData(today).applications.map((application) => [application.id, application]));
  let updated = 0;
  await d.transaction("rw", d.applications, async () => {
    for (const [id, oldIdentities] of Object.entries(LEGACY_SAMPLE_IDENTITIES)) {
      const current = await d.applications.get(id);
      const replacement = seeded.get(id);
      if (!current?.isSample || !replacement || !oldIdentities.some((old) => old.company === current.company && old.role === current.role)) continue;
      await d.applications.update(id, {
        company: replacement.company,
        role: replacement.role,
        locationType: replacement.locationType,
        city: replacement.city,
        source: replacement.source,
        url: replacement.url,
        salaryText: replacement.salaryText,
        resume: replacement.resume,
        updatedAt: nowIso(),
      });
      updated++;
    }
  });
  return updated;
}

/** Adds only the sample records that are missing. Returns how many applications were added. */
export async function loadSampleData(d: JobTrackerDb, today = new Date()): Promise<number> {
  const s = buildSampleData(today);
  let added = 0;
  await d.transaction("rw", recordTables(d), async () => {
    const missing = async <T extends { id: string }>(get: (ids: string[]) => Promise<(T | undefined)[]>, items: T[]) => {
      const existing = await get(items.map((x) => x.id));
      return items.filter((_, i) => !existing[i]);
    };
    const newApps = await missing((ids) => d.applications.bulkGet(ids), s.applications);
    added = newApps.length;
    await d.applications.bulkAdd(newApps);
    await d.stageEvents.bulkAdd(await missing((ids) => d.stageEvents.bulkGet(ids), s.stageEvents));
    await d.interviews.bulkAdd(await missing((ids) => d.interviews.bulkGet(ids), s.interviews));
    await d.contacts.bulkAdd(await missing((ids) => d.contacts.bulkGet(ids), s.contacts));
    await d.offers.bulkAdd(await missing((ids) => d.offers.bulkGet(ids), s.offers));
    await d.resumes.bulkAdd(await missing((ids) => d.resumes.bulkGet(ids), s.resumes));
    await d.tasks.bulkAdd(await missing((ids) => d.tasks.bulkGet(ids), s.tasks));
    await d.goals.bulkAdd(await missing((ids) => d.goals.bulkGet(ids), s.goals));
  });
  return added;
}

/** Deletes only records tagged as sample. Returns how many applications were removed. */
export async function removeSampleData(d: JobTrackerDb): Promise<number> {
  let removed = 0;
  await d.transaction("rw", recordTables(d), async () => {
    for (const table of recordTables(d)) {
      const n = await table.filter((r) => r.isSample).delete();
      if (table === d.applications) removed = n;
    }
  });
  return removed;
}

export interface Snapshot {
  tables: Record<string, unknown[]>;
}

/** Copies every record so a destructive action can be undone. */
export async function takeSnapshot(d: JobTrackerDb): Promise<Snapshot> {
  const tables: Record<string, unknown[]> = {};
  for (const table of recordTables(d)) tables[table.name] = await table.toArray();
  return { tables };
}

export async function restoreSnapshot(d: JobTrackerDb, snap: Snapshot): Promise<void> {
  await d.transaction("rw", recordTables(d), async () => {
    for (const table of recordTables(d)) {
      await table.clear();
      const rows = snap.tables[table.name] ?? [];
      if (rows.length) await (table as unknown as { bulkPut(items: unknown[]): Promise<unknown> }).bulkPut(rows);
    }
  });
}

/** Deletes every record in this browser (preferences are kept). */
export async function clearAllRecords(d: JobTrackerDb): Promise<void> {
  await d.transaction("rw", recordTables(d), async () => {
    for (const table of recordTables(d)) await table.clear();
  });
}
