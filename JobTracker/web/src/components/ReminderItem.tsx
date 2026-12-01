"use client";

import { formatDay } from "@/lib/dates";
import { moveApplication, undoMove } from "@/lib/applications";
import { db } from "@/lib/db";
import { usePrefs } from "@/lib/hooks";
import { markDone, restoreReminder, snooze, SNOOZE_DAYS } from "@/lib/reminders";
import type { ReminderView } from "@/lib/reminderText";
import type { Reminder } from "@/lib/types";
import { useAppUI } from "./AppUI";
import { useToast } from "./Toast";

const SNOOZE_LABEL: Record<number, string> = { 1: "1 day", 3: "3 days", 7: "1 week" };

/** One due reminder: Done (or Mark Ghosted), Snooze 1 day / 3 days / 1 week, and a link that opens its job. */
export function ReminderItem({ r, view }: { r: Reminder; view: ReminderView }) {
  const toast = useToast();
  const prefs = usePrefs();
  const { openJob } = useAppUI();

  const done = async () => {
    const prev = await markDone(db, r.id);
    if (prev) toast("Marked as done.", () => restoreReminder(db, prev));
  };
  const ghost = async () => {
    if (!r.applicationId) return;
    const prev = await moveApplication(db, r.applicationId, "Ghosted");
    if (prev) toast(`${prev.company} moved to Ghosted.`, () => undoMove(db, prev));
  };
  const doSnooze = async (days: number) => {
    const res = await snooze(db, r.id, days, prefs);
    if (!res) return;
    const when = formatDay(res.until);
    toast(res.pastDeadline ? `Snoozed until ${when}. That is after the deadline.` : `Snoozed until ${when}.`, () => restoreReminder(db, res.previous));
  };

  return (
    <li data-testid="due-item" data-type={r.type}>
      <span className={`dot ${view.cls}`} />
      <div>
        <b>{view.title}</b>
        {view.company && (
          <>
            {" · "}
            <button type="button" className="link" onClick={() => r.applicationId && openJob(r.applicationId)}>
              {view.company}
            </button>
          </>
        )}
        <div className="s">{view.sub}</div>
      </div>
      <div className="acts">
        {view.ghost ? (
          <button type="button" className="btn sm" onClick={ghost}>
            Mark Ghosted
          </button>
        ) : (
          <button type="button" className="btn sm" onClick={done}>
            Done
          </button>
        )}
        <select
          className="btn sm ghost"
          aria-label={`Snooze ${view.title}`}
          value=""
          onChange={(e) => {
            if (e.target.value) void doSnooze(Number(e.target.value));
          }}
          style={{ width: "auto" }}
        >
          <option value="">Snooze</option>
          {SNOOZE_DAYS.map((d) => (
            <option key={d} value={d}>
              {SNOOZE_LABEL[d]}
            </option>
          ))}
        </select>
      </div>
    </li>
  );
}
