import type { JobTrackerDb } from "./db";
import type { Prefs, ReminderRuleKey } from "./types";
import { nowIso } from "./dates";

/** Reminder rules and their descriptions, from the prototype's Settings page. */
export const REMINDER_RULES: { key: ReminderRuleKey; name: string; detail: string }[] = [
  { key: "followUp", name: "Follow-up after applying", detail: "+7 and +14 days" },
  { key: "deadline", name: "Application deadline", detail: "3 days and 1 day before" },
  { key: "interview", name: "Interview", detail: "24 hours and 1 hour before" },
  { key: "thankYou", name: "Thank-you note", detail: "Day after an interview" },
  { key: "stale", name: "Stale application", detail: "No activity for 14 days" },
  { key: "ghosted", name: "Suggest Ghosted", detail: "No reply after 21 days" },
  { key: "reconnect", name: "Reconnect with contact", detail: "After 30 days of no contact" },
  { key: "offerDeadline", name: "Offer deadline", detail: "3 days before" },
];

/** Timezones offered in the prototype's Settings page. */
export const TIMEZONES = ["Asia/Kolkata", "Europe/London", "America/New_York"] as const;

export const DEFAULT_PREFS: Prefs = {
  id: "prefs",
  updatedAt: "1970-01-01T00:00:00.000Z",
  timezone: "Asia/Kolkata",
  reminderTime: "09:00",
  quietStart: "22:00",
  quietEnd: "08:00",
  followUpStage: false,
  weeklyGoal: 10,
  popups: true,
  digestTime: "09:00",
  rules: {
    followUp: true,
    deadline: true,
    interview: true,
    thankYou: true,
    stale: true,
    ghosted: true,
    reconnect: true,
    offerDeadline: true,
  },
};

export async function getPrefs(d: JobTrackerDb): Promise<Prefs> {
  const stored = await d.prefs.get("prefs");
  return stored ? { ...DEFAULT_PREFS, ...stored, rules: { ...DEFAULT_PREFS.rules, ...stored.rules } } : DEFAULT_PREFS;
}

export async function updatePrefs(d: JobTrackerDb, patch: Partial<Omit<Prefs, "id">>): Promise<void> {
  const current = await getPrefs(d);
  await d.prefs.put({ ...current, ...patch, id: "prefs", updatedAt: nowIso() });
}
