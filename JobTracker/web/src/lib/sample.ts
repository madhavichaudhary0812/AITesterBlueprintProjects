import type { JobTrackerDb } from "./db";
import { recordTables } from "./db";
import { dateOffset, formatShort, nowIso, timestampOffset } from "./dates";
import type {
  Application,
  Contact,
  EmploymentType,
  Goal,
  Interview,
  LocationType,
  Offer,
  Priority,
  ResumeVersion,
  StageEvent,
  StageName,
  Task,
} from "./types";

/**
 * Sample data copied from the prototype (index.html), which is dated 2 Dec 2026.
 * Every date is stored as a day offset from that date and rebuilt relative to
 * "today", so every badge state shows whenever the data is loaded (PRD module 1).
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
  { company: "Kestrel Pay", role: "Product Designer", locationType: "Hybrid", city: "Bengaluru", source: "LinkedIn", history: [["Wishlist", -12], ["Applied", -7]], url: "https://www.linkedin.com/jobs/search/?keywords=Product%20Designer", salaryText: "₹16–20 LPA", resume: "Design v3", nextAction: "Follow up with recruiter", priority: 3, industry: "Fintech" },
  { company: "Lumen Labs", role: "Frontend Engineer", locationType: "Remote", city: "", source: "Naukri", history: [["Wishlist", -22], ["Applied", -20], ["Screening", -13], ["Interviewing", -6]], salaryText: "₹22–26 LPA", resume: "Frontend v2", nextAction: "Prepare system design", priority: 3, industry: "Developer tools" },
  { company: "Saffron Foods", role: "HR Generalist", locationType: "On-site", city: "Pune", source: "Referral", history: [["Applied", -29], ["Screening", -26], ["Interviewing", -19], ["Offer", -5]], salaryText: "₹10 LPA", resume: "HR v1", referral: "Ananya Rao", offerReplyBy: 7, nextAction: "Decide on offer", priority: 2, industry: "Food and beverage" },
  { company: "Bluepeak Analytics", role: "Data Analyst", locationType: "Hybrid", city: "Mumbai", source: "Greenhouse", history: [["Wishlist", -4]], deadline: 2, resume: "Analytics v1", nextAction: "Tailor CV and apply", priority: 3, industry: "Analytics" },
  { company: "Tarang Media", role: "UX Writer", locationType: "Remote", city: "", source: "LinkedIn", history: [["Wishlist", -2]], url: "https://www.linkedin.com/jobs/search/?keywords=UX%20Writer", deadline: 10, employmentType: "Contract", industry: "Media" },
  { company: "Indigo Freight", role: "Backend Developer", locationType: "On-site", city: "Hyderabad", source: "Naukri", history: [["Applied", -2]], resume: "Backend v1", industry: "Logistics" },
  { company: "Orbit Health", role: "QA Engineer", locationType: "Hybrid", city: "Chennai", source: "Referral", history: [["Applied", -20], ["Screening", -15]], referral: "Vikram Shah", resume: "QA v2", nextAction: "Chase screening result", industry: "Healthcare" },
  { company: "Nimbus Retail", role: "Full Stack Developer", locationType: "Remote", city: "", source: "Wellfound", history: [["Applied", -30], ["Screening", -23], ["Rejected", -12]], reason: "Rejection email", resume: "Frontend v2", industry: "Retail" },
  { company: "Verdant Energy", role: "Product Analyst", locationType: "On-site", city: "Gurugram", source: "Indeed", history: [["Applied", -35]], resume: "Analytics v1", industry: "Energy" },
  { company: "Papercraft Studio", role: "Content Designer", locationType: "Hybrid", city: "Bengaluru", source: "LinkedIn", history: [["Applied", -18], ["Screening", -12], ["Interviewing", -1]], url: "https://www.linkedin.com/jobs/search/?keywords=Content%20Designer", resume: "Content v2", nextAction: "Send thank-you note", priority: 2, industry: "Design agency" },
  { company: "Cobalt Cloud", role: "Senior Platform Engineer – Infrastructure Reliability & Developer Experience", locationType: "Remote", city: "", source: "Lever", history: [["Applied", -8]], resume: "Backend v1", industry: "Cloud" },
  { company: "Meridian Bank", role: "Business Analyst", locationType: "On-site", city: "Mumbai", source: "Workday", history: [["Applied", -31], ["Screening", -27], ["Interviewing", -20], ["Offer", -2]], salaryText: "₹12.5 LPA", offerReplyBy: 13, resume: "Analytics v1", industry: "Banking" },
  { company: "Quill Robotics", role: "ML Engineer", locationType: "Hybrid", city: "Bengaluru", source: "LinkedIn", history: [["Applied", -24], ["Withdrawn", -10]], reason: "Not a good fit", industry: "Robotics" },
  { company: "Ferro Motors", role: "Data Engineer", locationType: "On-site", city: "Pune", source: "Naukri", history: [["Applied", -43], ["Ghosted", -17]], industry: "Automotive" },
  { company: "Halo Learning", role: "Product Designer", locationType: "Remote", city: "", source: "Wellfound", history: [["Applied", -5]], resume: "Design v3", industry: "Edtech" },
  { company: "Sundial Travel", role: "UI Designer", locationType: "Hybrid", city: "Delhi", source: "Instahyre", history: [["Applied", -2]], url: "https://www.instahyre.com/", resume: "Design v3", industry: "Travel" },
  { company: "Lotus Fintech", role: "Product Analyst", locationType: "Hybrid", city: "Bengaluru", source: "Referral", history: [["Applied", -1]], resume: "Analytics v1", employmentType: "Contract", industry: "Fintech" },
  { company: "Peak Logistics", role: "Operations Analyst", locationType: "On-site", city: "Chennai", source: "Naukri", history: [["Applied", 0]], resume: "Analytics v1", industry: "Logistics" },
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
  const interviews: Interview[] = [
    iv(1, "Lumen Labs", 1, 15, { round: "Technical", mode: "Video", interviewer: "Meera Iyer", notes: "Revise React performance and a small system design" }),
    iv(2, "Papercraft Studio", 2, 11, { round: "Manager", mode: "Video", interviewer: "Kabir Das", notes: "Bring 2 writing samples" }),
    iv(3, "Papercraft Studio", -1, 11, { round: "HR screen", mode: "Phone", interviewer: "Riya Menon", selfRating: 4, result: "Passed", nextRound: `Manager round ${short(2)}`, notes: "Asked about notice period (30 days)" }),
    iv(4, "Lumen Labs", -6, 16, { round: "HR screen", mode: "Video", interviewer: "Meera Iyer", selfRating: 5, result: "Passed", nextRound: `Technical round ${short(1)}`, notes: "Good fit on remote work" }),
    iv(5, "Meridian Bank", -8, 10, { round: "Final", mode: "On-site", interviewer: "Panel of 3", selfRating: 3, result: "Offer", nextRound: "Offer received", notes: "Case study on loan data" }),
    iv(6, "Saffron Foods", -12, 12, { round: "Final", mode: "On-site", interviewer: "Head of HR", selfRating: 4, result: "Offer", nextRound: "Offer received", notes: "Discussed joining date" }),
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
    ct(2, "Vikram Shah", "Orbit Health", "QA lead", -13, "Submitted"),
    ct(3, "Meera Iyer", "Lumen Labs", "Recruiter", -6, "None"),
    ct(4, "Arjun Nair", "Cobalt Cloud", "Engineering manager", -33, "Asked"),
    ct(5, "Sana Qureshi", "Lotus Fintech", "Product lead", -3, "Agreed"),
  ];

  const offers: Offer[] = [
    { ...base, id: "sample-offer-1", applicationId: appIdByCompany("Meridian Bank"), base: 11, bonus: 1.5, stock: 0, noticePeriod: "60 days", joiningDate: day(61), location: "Mumbai · On-site", deadline: day(13), benefits: "Health cover, PF" },
    { ...base, id: "sample-offer-2", applicationId: appIdByCompany("Saffron Foods"), base: 9.5, bonus: 0.5, stock: 0, noticePeriod: "30 days", joiningDate: day(33), location: "Pune · On-site", deadline: day(7), benefits: "Health cover, meals" },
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
    rv(1, "Design v3", "Product Designer", "Figma, research, design systems", true),
    rv(2, "Frontend v2", "Frontend Engineer", "React, TypeScript, performance"),
    rv(3, "Analytics v1", "Data and product analyst", "SQL, Python, dashboards"),
    rv(4, "Backend v1", "Backend and platform", "Node, Postgres, AWS"),
    rv(5, "Content v2", "Content Designer", "UX writing, content strategy"),
    rv(6, "QA v2", "QA Engineer", "Selenium, API testing"),
    rv(7, "HR v1", "HR Generalist", "Recruiting, onboarding"),
  ];

  const tasks: Task[] = [
    { ...base, id: "sample-task-1", applicationId: appIdByCompany("Bluepeak Analytics"), title: "Update CV", detail: "Analytics version for Bluepeak Analytics" },
  ];

  const gl = (n: number, title: string, done: boolean, automatic = false): Goal => ({ ...base, id: `sample-goal-${n}`, title, done, automatic });
  const goals: Goal[] = [
    gl(1, "Apply to 10 jobs this week", false, true),
    gl(2, "Get 2 referrals this month", true),
    gl(3, "Finish 3 mock interviews", false),
    gl(4, "Update LinkedIn headline", true),
    gl(5, "Follow up on every application within 7 days", false),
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
