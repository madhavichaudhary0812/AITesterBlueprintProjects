"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useMemo, useState } from "react";
import { db } from "./db";
import { usePrefs } from "./hooks";
import { claimPopups, dueNow, reconcile } from "./reminders";
import { describe, type ReminderContext } from "./reminderText";
import type { Reminder } from "./types";

/** Re-renders every minute so due lists stay current. */
export function useNow(intervalMs = 60_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

export function useReminderContext(): ReminderContext {
  const data = useLiveQuery(async () => {
    const [apps, interviews, contacts, tasks] = await Promise.all([db.applications.toArray(), db.interviews.toArray(), db.contacts.toArray(), db.tasks.toArray()]);
    return { apps, interviews, contacts, tasks };
  }, []);
  return useMemo(
    () => ({
      apps: new Map((data?.apps ?? []).map((a) => [a.id, a])),
      interviews: new Map((data?.interviews ?? []).map((v) => [v.id, v])),
      contacts: new Map((data?.contacts ?? []).map((c) => [c.id, c])),
      tasks: new Map((data?.tasks ?? []).map((t) => [t.id, t])),
    }),
    [data],
  );
}

export function useReminders(): Reminder[] {
  return useLiveQuery(() => db.reminders.toArray(), []) ?? [];
}

/** Due reminders whose target still exists. */
export function useDue(): { due: Reminder[]; ctx: ReminderContext; now: Date } {
  const now = useNow();
  const ctx = useReminderContext();
  const all = useReminders();
  const due = dueNow(all, now).filter((r) => !r.applicationId || ctx.apps.has(r.applicationId));
  return { due, ctx, now };
}

export function notificationPermission(): NotificationPermission | "unsupported" {
  try {
    return "Notification" in window ? Notification.permission : "unsupported";
  } catch {
    return "unsupported";
  }
}

/**
 * Keeps reminders in step with the data, and while the app is open shows a browser pop-up for
 * each newly due reminder (guests: in-browser engine; RICE-POT milestone 3).
 */
export function useReminderEngine(signedIn = false): void {
  const prefs = usePrefs();
  const now = useNow();
  const input = useLiveQuery(async () => {
    const [apps, interviews, contacts, tasks, events] = await Promise.all([db.applications.toArray(), db.interviews.toArray(), db.contacts.toArray(), db.tasks.toArray(), db.stageEvents.toArray()]);
    const real = new Set(apps.filter((a) => !a.isSample).map((a) => a.id));
    const firstUseAt = events.filter((e) => real.has(e.applicationId)).map((e) => e.changedAt).sort()[0];
    return { apps, interviews, contacts, tasks, firstUseAt };
  }, []);

  useEffect(() => {
    if (!input) return;
    // Signed-in users are backed up in the cloud, so the guest backup reminder is left out.
    void reconcile(db, signedIn ? { ...input, firstUseAt: undefined, prefs: { ...prefs, lastBackupAt: undefined }, now } : { ...input, prefs, now });
  }, [input, prefs, now, signedIn]);

  useEffect(() => {
    if (!input || !prefs.popups || notificationPermission() !== "granted") return;
    const ctx: ReminderContext = {
      apps: new Map(input.apps.map((a) => [a.id, a])),
      interviews: new Map(input.interviews.map((v) => [v.id, v])),
      contacts: new Map(input.contacts.map((c) => [c.id, c])),
      tasks: new Map(input.tasks.map((t) => [t.id, t])),
    };
    void claimPopups(db, now).then((list) => {
      for (const r of list) {
        const v = describe(r, ctx, now);
        try {
          new Notification(v.company ? `${v.title} · ${v.company}` : v.title, { body: v.sub, tag: r.id });
        } catch {
          /* some browsers only allow notifications from a service worker */
        }
      }
    });
  }, [input, prefs.popups, now]);
}
