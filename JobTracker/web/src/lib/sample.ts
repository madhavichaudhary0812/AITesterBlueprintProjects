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
  { company: "Kestrel Pay", role: "Senior QA Automation Engineer", locationType: "Hybrid", city: "Bengaluru", source: "LinkedIn", history: [["Wishlist", -12], ["Applied", -7]], url: "https://www.linkedin.com/jobs/search/?keywords=QA%20Automation", salaryText: "₹28–34 LPA", resume: "QA Architect v1", nextAction: "Follow up with recruiter", priority: 3, industry: "Fintech" },
  { company: "Lumen Labs", role: "QA Automation Architect", locationType: "Remote", city: "", source: "Naukri", history: [["Wishlist", -22], ["Applied", -20], ["Screening", -13], ["Interviewing", -6]], salaryText: "₹38–45 LPA", resume: "Automation v2", nextAction: "Prepare automation architecture examples", priority: 3, industry: "Developer tools" },
  { company: "Saffron Foods", role: "QA Engineering Manager", locationType: "On-site", city: "Pune", source: "Referral", history: [["Applied", -29], ["Screening", -26], ["Interviewing", -19], ["Offer", -5]], salaryText: "₹32 LPA", resume: "QA Lead v2", referral: "Ananya Rao", offerReplyBy: 7, nextAction: "Review the offer", priority: 2, industry: "Food and beverage" },
  { company: "Bluepeak Analytics", role: "Lead QA Engineer — API & Data", locationType: "Hybrid", city: "Mumbai", source: "Greenhouse", history: [["Wishlist", -4]], deadline: 2, resume: "API QA v1", nextAction: "Tailor CV and apply", priority: 3, industry: "Analytics" },
  { company: "Tarang Media", role: "Senior SDET — Web Automation", locationType: "Remote", city: "", source: "LinkedIn", history: [["Wishlist", -2]], url: "https://www.linkedin.com/jobs/search/?keywords=Senior%20SDET", deadline: 10, employmentType: "Contract", industry: "Media" },
  { company: "Indigo Freight", role: "Senior QA Automation Engineer", locationType: "On-site", city: "Hyderabad", source: "Naukri", history: [["Applied", -2]], resume: "Automation v2", industry: "Logistics" },
  { company: "Orbit Health", role: "QA Architect — Healthcare Platforms", locationType: "Hybrid", city: "Chennai", source: "Referral", history: [["Applied", -20], ["Screening", -15]], referral: "Vikram Shah", resume: "QA Architect v1", nextAction: "Follow up on screening", industry: "Healthcare" },
  { company: "Nimbus Retail", role: "Principal QA Automation Engineer", locationType: "Remote", city: "", source: "Wellfound", history: [["Applied", -30], ["Screening", -23], ["Rejected", -12]], reason: "Role closed after team restructure", resume: "QA Architect v1", industry: "Retail" },
  { company: "Verdant Energy", role: "QA Automation Lead", locationType: "On-site", city: "Gurugram", source: "Indeed", history: [["Applied", -35]], resume: "QA Lead v2", industry: "Energy" },
  { company: "Papercraft Studio", role: "Senior Quality Engineering Lead", locationType: "Hybrid", city: "Bengaluru", source: "LinkedIn", history: [["Applied", -18], ["Screening", -12], ["Interviewing", -1]], url: "https://www.linkedin.com/jobs/search/?keywords=Quality%20Engineering%20Lead", resume: "QA Lead v2", nextAction: "Send thank-you note", priority: 2, industry: "Design agency" },
  { company: "Cobalt Cloud", role: "Quality Engineering Architect", locationType: "Remote", city: "", source: "Lever", history: [["Applied", -8]], resume: "Automation v2", industry: "Cloud" },
  { company: "Meridian Bank", role: "QA Delivery Architect", locationType: "On-site", city: "Mumbai", source: "Workday", history: [["Applied", -31], ["Screening", -27], ["Interviewing", -20], ["Offer", -2]], salaryText: "₹36 LPA", offerReplyBy: 13, resume: "QA Architect v1", industry: "Banking" },
  { company: "Quill Robotics", role: "SDET — Robotics Test Platform", locationType: "Hybrid", city: "Bengaluru", source: "LinkedIn", history: [["Applied", -24], ["Withdrawn", -10]], reason: "Not a good fit", industry: "Robotics" },
  { company: "Ferro Motors", role: "Senior Test Automation Lead", locationType: "On-site", city: "Pune", source: "Naukri", history: [["Applied", -43], ["Ghosted", -17]], industry: "Automotive" },
  { company: "Halo Learning", role: "QA Automation Architect", locationType: "Remote", city: "", source: "Wellfound", history: [["Applied", -5]], resume: "QA Architect v1", industry: "Edtech" },
  { company: "Sundial Travel", role: "Senior Mobile QA Engineer", locationType: "Hybrid", city: "Delhi", source: "Instahyre", history: [["Applied", -2]], url: "https://www.instahyre.com/", resume: "Mobile QA v1", industry: "Travel" },
  { company: "Lotus Fintech", role: "QA Automation Consultant", locationType: "Hybrid", city: "Bengaluru", source: "Referral", history: [["Applied", -1]], resume: "QA Lead v2", employmentType: "Contract", industry: "Fintech" },
  { company: "Peak Logistics", role: "QA Program Lead", locationType: "On-site", city: "Chennai", source: "Naukri", history: [["Applied", 0]], resume: "QA Architect v1", industry: "Logistics" },
];

const appId = (i: number) => `sample-app-${String(i + 1).padStart(2, "0")}`;
const appIdByCompany = (company: string) => appId(APPS.findIndex((a) => a.company === company));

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
    iv(1, "Lumen Labs", 1, 15, {
      round: "Technical", mode: "Video", interviewer: "Meera Iyer", notes: "QA automation architect practice round",
      questions: [
        qaQuestion("sample-q-architecture", "System Design", "How would you design a maintainable automation strategy for a product used by several engineering teams?", "Start with risk and user journeys, then define API and UI layers, shared fixtures, reliable test data, parallel CI runs, and clear ownership. Measure escaped defects and feedback time rather than raw test count.", "Hard", "Use a real project example and explain the trade-offs you made."),
        qaQuestion("sample-q-playwright", "Technical", "How do you keep a Playwright suite reliable and fast in CI?", "Use role-based locators, isolated fixtures, deterministic test data, parallel workers, and traces for diagnosis. Keep critical smoke coverage fast; quarantine flaky tests only with an owner and a fix deadline.", "Medium", "Be ready to discuss a specific flaky-test root cause and its prevention."),
      ],
    }),
    iv(2, "Papercraft Studio", 2, 11, {
      round: "Manager", mode: "Video", interviewer: "Kabir Das", notes: "Quality leadership and cross-team influence",
      questions: [
        qaQuestion("sample-q-leadership", "Managerial", "How would you raise quality standards across teams without slowing delivery?", "Agree on a small set of risk-based quality gates with engineering, make reusable patterns easy to adopt, and use defect trends and cycle time to guide improvements. Coach teams instead of making QA a final approval step.", "Hard", "Describe how you influenced teams and measured adoption."),
      ],
    }),
    iv(3, "Papercraft Studio", -1, 11, {
      round: "HR screen", mode: "Phone", interviewer: "Riya Menon", selfRating: 4, result: "Passed", nextRound: `Manager round ${short(2)}`, notes: "Discussed senior QA experience and collaboration",
      questions: [
        qaQuestion("sample-q-experience", "Behavioural", "Tell me about a quality improvement you led across a product team.", "Use a concise situation, action, and result: explain the customer or delivery risk, how you aligned the team, and what measurable outcome changed.", "Medium", "Replace this outline with your own truthful example and metrics."),
      ],
    }),
    iv(4, "Lumen Labs", -6, 16, {
      round: "HR screen", mode: "Video", interviewer: "Meera Iyer", selfRating: 5, result: "Passed", nextRound: `Technical round ${short(1)}`, notes: "Senior QA role and remote collaboration",
      questions: [
        qaQuestion("sample-q-motivation", "HR", "Why are you interested in a QA Automation Architect role?", "Connect the role to building sustainable quality practices, enabling teams with automation, and improving customer confidence. Keep the answer specific to the organization and your actual experience.", "Easy", "Personalize this answer before using it in a real interview."),
      ],
    }),
    iv(5, "Meridian Bank", -8, 10, {
      round: "Final", mode: "On-site", interviewer: "Panel of 3", selfRating: 3, result: "Offer", nextRound: "Offer received", notes: "Final QA architecture and risk review",
      questions: [
        qaQuestion("sample-q-api", "Technical", "How would you validate a critical banking API beyond its happy path?", "Cover schema and contract checks, authorization boundaries, invalid and boundary inputs, idempotency, data integrity, audit events, and resilience. Prioritize cases by transaction and customer impact.", "Hard", "Mention safe handling of sensitive test data and environment controls."),
      ],
    }),
    iv(6, "Saffron Foods", -12, 12, {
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
    ct(1, "Ananya Rao", "Saffron Foods", "Talent partner", -4, "Submitted"),
    ct(2, "Vikram Shah", "Orbit Health", "QA director", -13, "Submitted"),
    ct(3, "Meera Iyer", "Lumen Labs", "Technical recruiter", -6, "None"),
    ct(4, "Arjun Nair", "Cobalt Cloud", "Quality engineering director", -33, "Asked"),
    ct(5, "Sana Qureshi", "Lotus Fintech", "QA engineering manager", -3, "Agreed"),
  ];

  const offers: Offer[] = [
    { ...base, id: "sample-offer-1", applicationId: appIdByCompany("Meridian Bank"), base: 32, bonus: 3, stock: 2, noticePeriod: "60 days", joiningDate: day(61), location: "Mumbai · On-site", deadline: day(13), benefits: "Health cover, PF, annual learning budget" },
    { ...base, id: "sample-offer-2", applicationId: appIdByCompany("Saffron Foods"), base: 29, bonus: 2.5, stock: 0, noticePeriod: "30 days", joiningDate: day(33), location: "Pune · On-site", deadline: day(7), benefits: "Health cover, meals, flexible leave" },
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
    { ...base, id: "sample-task-1", applicationId: appIdByCompany("Bluepeak Analytics"), title: "Update CV", detail: "API and data QA version for Bluepeak Analytics" },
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
