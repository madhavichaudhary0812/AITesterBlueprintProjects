import { formatShort } from "./dates";
import { dateFromKey, daysBetween } from "./derived";
import { effectiveDue } from "./reminders";
import type { Application, Contact, Interview, Reminder, Task } from "./types";

export interface ReminderContext {
  apps: Map<string, Application>;
  interviews: Map<string, Interview>;
  contacts: Map<string, Contact>;
  tasks: Map<string, Task>;
}

export interface ReminderView {
  title: string;
  sub: string;
  cls: string;
  company?: string;
  /** Ghosted suggestion offers "Mark Ghosted" instead of Done. */
  ghost?: boolean;
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

/** Wording follows the prototype's Today list where it exists. */
export function describe(r: Reminder, ctx: ReminderContext, now: Date): ReminderView {
  const app = r.applicationId ? ctx.apps.get(r.applicationId) : undefined;
  const company = app?.company;
  const role = app?.role ?? "";
  const applied = app?.appliedAt ? daysBetween(new Date(app.appliedAt), now) : 0;
  switch (r.type) {
    case "followUp7":
    case "followUp14": {
      const late = daysBetween(effectiveDue(r), now);
      return { title: late > 0 ? `Follow-up overdue by ${plural(late, "day")}` : "Follow up today", sub: `${role} · applied ${applied} days ago`, cls: "am", company };
    }
    case "deadline3":
    case "deadline1": {
      const n = app?.deadline ? daysBetween(now, dateFromKey(app.deadline)) : 0;
      return { title: `Deadline in ${plural(n, "day")}`, sub: `${role} · apply by ${app?.deadline ? formatShort(dateFromKey(app.deadline)) : ""}`, cls: "rd", company };
    }
    case "interview24h":
    case "interview1h": {
      const v = ctx.interviews.get(r.targetId);
      const at = v ? new Date(v.startsAt) : now;
      return { title: `${v?.round ?? ""} interview ${daysBetween(now, at) === 0 ? "today" : "tomorrow"} at ${hhmm(at)}`, sub: `${v?.mode ?? ""}${v?.interviewer ? ` with ${v.interviewer}` : ""}`, cls: "bl", company };
    }
    case "thankYou": {
      const v = ctx.interviews.get(r.targetId);
      return { title: "Send a thank-you note", sub: `${v?.round ?? ""}${v?.interviewer ? ` with ${v.interviewer}` : ""}`, cls: "bl", company };
    }
    case "stale": {
      const n = app ? daysBetween(new Date(app.lastActivityAt), now) : 14;
      return { title: `Stale: no activity for ${n} days`, sub: `${role} · ${app?.stage ?? ""}`, cls: "vi", company };
    }
    case "ghosted":
      return { title: `No reply in ${applied} days`, sub: `${role} · mark as Ghosted?`, cls: "dk", company, ghost: true };
    case "reconnect": {
      const c = ctx.contacts.get(r.targetId);
      const n = c ? daysBetween(new Date(c.lastContactedAt), now) : 30;
      return { title: `Reconnect with ${c?.name ?? "a contact"}`, sub: `${c?.role ?? ""} at ${c?.company ?? ""} · last contact ${n} days ago`, cls: "vi", company: c?.company };
    }
    case "offerDeadline": {
      const n = app?.offerReplyBy ? daysBetween(now, dateFromKey(app.offerReplyBy)) : 0;
      return { title: `Decide on offer in ${plural(n, "day")}`, sub: `${role} · reply by ${app?.offerReplyBy ? formatShort(dateFromKey(app.offerReplyBy)) : ""}`, cls: "gr", company };
    }
    case "task": {
      const t = ctx.tasks.get(r.targetId);
      return { title: `Task · ${t?.title ?? ""}`, sub: t?.detail ?? role, cls: "mg", company };
    }
    case "custom":
      return { title: `Reminder · ${r.note ?? ""}`, sub: role, cls: "mg", company };
    case "backup":
      return { title: "Back up your data", sub: "Your data is only in this browser. Download a backup in Settings or sign in.", cls: "rd" };
  }
}
