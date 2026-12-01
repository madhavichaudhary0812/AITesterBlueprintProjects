import { formatShort, toDateKey } from "./dates";
import { CLOSED_STAGES } from "./stages";
import type { Application, Interview, StageEvent, StageName } from "./types";

const DAY = 864e5;
const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** Whole days from `from` to `to` by local calendar date. */
export function daysBetween(from: Date, to: Date): number {
  return Math.round((midnight(to) - midnight(from)) / DAY);
}

export const dateFromKey = (k: string) => new Date(`${k}T00:00:00`);

export function daysSinceApplied(a: Application, today: Date): number | null {
  return a.appliedAt ? daysBetween(new Date(a.appliedAt), today) : null;
}

/** Ladder rank used for funnel maths (Wishlist 0 … Accepted 5). */
const LADDER: StageName[] = ["Wishlist", "Applied", "Screening", "Interviewing", "Offer", "Accepted"];

/** Highest ladder step a job reached, from its stage history. */
export function reached(a: Application, events: StageEvent[]): number {
  const own = events.filter((e) => e.applicationId === a.id).map((e) => LADDER.indexOf(e.toStage));
  return Math.max(LADDER.indexOf(a.stage), ...own, a.appliedAt ? 1 : 0);
}

/** Stale: no activity for 14 days while in Screening, Interviewing or Follow-up (prototype rule). */
export function isStale(a: Application, today: Date): boolean {
  return (["Screening", "Interviewing", "Follow-up"] as StageName[]).includes(a.stage) && daysBetween(new Date(a.lastActivityAt), today) >= 14;
}

export interface Badge {
  text: string;
  cls: string;
}

const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

/** Next follow-up after applying: +7 days, then +14 (PRD module 4). */
export function nextFollowUp(a: Application, today: Date): Date | null {
  if (!a.appliedAt || !["Applied", "Follow-up"].includes(a.stage)) return null;
  const applied = new Date(a.appliedAt);
  const since = daysBetween(applied, today);
  if (since >= 21) return null;
  const offset = since <= 7 ? 7 : 14;
  return new Date(applied.getFullYear(), applied.getMonth(), applied.getDate() + offset);
}

/** Next-reminder badge on a card, following the prototype's badge() rules. */
export function cardBadge(a: Application, interviews: Interview[], today: Date): Badge | null {
  if (isStale(a, today)) return { text: "Stale 14+ days", cls: "vi" };
  if (a.stage === "Wishlist" && a.deadline) {
    const n = daysBetween(today, dateFromKey(a.deadline));
    return { text: `Apply by ${formatShort(dateFromKey(a.deadline))}`, cls: n <= 3 ? "rd" : "gy" };
  }
  if ((a.stage === "Applied" || a.stage === "Follow-up") && a.appliedAt) {
    if ((daysSinceApplied(a, today) ?? 0) >= 21) return { text: "No reply 21+ days", cls: "dk" };
    const f = nextFollowUp(a, today);
    if (f) {
      const g = daysBetween(today, f);
      if (g < 0) return { text: "Follow-up overdue", cls: "rd" };
      if (g === 0) return { text: "Follow up today", cls: "am" };
      return { text: `Follow up in ${g} d`, cls: "gy" };
    }
    return null;
  }
  if (a.stage === "Interviewing") {
    const next = interviews.filter((v) => v.applicationId === a.id && new Date(v.startsAt).getTime() >= midnight(today)).sort((x, y) => x.startsAt.localeCompare(y.startsAt))[0];
    if (next) {
      const d = new Date(next.startsAt);
      return { text: `${WD[d.getDay()]} ${hhmm(d)}`, cls: "bl" };
    }
    return null;
  }
  if (a.stage === "Offer" && a.offerReplyBy) return { text: `Reply by ${formatShort(dateFromKey(a.offerReplyBy))}`, cls: "gr" };
  if (CLOSED_STAGES.includes(a.stage)) return { text: a.stage, cls: a.stage === "Rejected" ? "rd" : a.stage === "Accepted" ? "gr" : "gy" };
  return a.referral ? { text: "Referral", cls: "vi" } : null;
}

export interface Kpis {
  total: number;
  applied: number;
  interviews: number;
  offers: number;
  rejected: number;
  interviewRate: number;
}

export const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

/** Top bar figures: total, applied, interviews, offers, rejected, interview rate (PRD). */
export function kpis(apps: Application[], events: StageEvent[]): Kpis {
  const applied = apps.filter((a) => reached(a, events) >= 1 || a.appliedAt);
  const iv = applied.filter((a) => reached(a, events) >= 3).length;
  return {
    total: apps.length,
    applied: applied.length,
    interviews: iv,
    offers: applied.filter((a) => reached(a, events) >= 4).length,
    rejected: apps.filter((a) => a.stage === "Rejected").length,
    interviewRate: pct(iv, applied.length),
  };
}

export function daysInStage(a: Application, events: StageEvent[], today: Date): number {
  const last = events.filter((e) => e.applicationId === a.id).sort((x, y) => x.changedAt.localeCompare(y.changedAt)).at(-1);
  return daysBetween(new Date(last?.changedAt ?? a.lastActivityAt), today);
}

export const appliedKey = (a: Application) => (a.appliedAt ? toDateKey(new Date(a.appliedAt)) : "");
