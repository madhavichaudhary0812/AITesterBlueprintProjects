"use client";

import { useAppUI } from "@/components/AppUI";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { useToast } from "@/components/Toast";
import { db } from "@/lib/db";
import { formatDay, nowIso } from "@/lib/dates";
import { daysBetween } from "@/lib/derived";
import { useApplications } from "@/lib/hooks";
import { useNow, useReminders } from "@/lib/reminderHooks";
import { effectiveDue, markDone, restoreReminder } from "@/lib/reminders";
import type { Reminder } from "@/lib/types";

const GROUPS = [
  { key: "Overdue", cls: "rd" },
  { key: "Due today", cls: "am" },
  { key: "Upcoming", cls: "bl" },
  { key: "Completed", cls: "gr" },
] as const;

/** Follow-ups 7 and 14 days after applying, grouped as overdue, due today, upcoming and completed (PRD module 4). */
export default function FollowUpsPage() {
  const apps = useApplications();
  const reminders = useReminders();
  const now = useNow();
  const toast = useToast();
  const { openJob } = useAppUI();
  const byId = new Map((apps ?? []).map((a) => [a.id, a]));

  const list = reminders.filter((r) => (r.type === "followUp7" || r.type === "followUp14") && r.status !== "cancelled" && r.applicationId && byId.has(r.applicationId));
  const group = (r: Reminder) => {
    if (r.status === "done") return "Completed";
    const n = daysBetween(now, effectiveDue(r));
    return n < 0 ? "Overdue" : n === 0 ? "Due today" : "Upcoming";
  };

  const reschedule = async (r: Reminder) => {
    const until = new Date(effectiveDue(r).getTime() + 3 * 864e5);
    await db.reminders.put({ ...r, status: "snoozed", snoozedUntil: until.toISOString(), updatedAt: nowIso() });
    toast(`Rescheduled to ${formatDay(until)}.`, () => restoreReminder(db, r));
  };
  const remove = async (r: Reminder) => {
    await db.reminders.put({ ...r, status: "cancelled", updatedAt: nowIso() });
    toast("Follow-up deleted.", () => restoreReminder(db, r));
  };

  return (
    <section className="view">
      <PageHeader title="Follow-ups" sub="Created automatically 7 and 14 days after you apply. Complete, reschedule or open the job." />
      {apps && apps.length === 0 ? (
        <EmptyState title="No follow-ups yet" text="Follow-ups appear 7 and 14 days after you mark a job as Applied." />
      ) : (
        <div className="stackc">
          {GROUPS.map(({ key, cls }) => {
            const items = list.filter((r) => group(r) === key).sort((a, b) => effectiveDue(a).getTime() - effectiveDue(b).getTime());
            return (
              <div key={key} className="card" data-group={key}>
                <h2>
                  <span className={cls}>●</span> {key}{" "}
                  <span className="sub" style={{ fontSize: 14 }}>
                    {items.length}
                  </span>
                </h2>
                {items.length ? (
                  <ul className="due">
                    {items.map((r) => {
                      const a = byId.get(r.applicationId!)!;
                      return (
                        <li key={r.id}>
                          <span className={`dot ${cls}`} />
                          <div>
                            <b>{r.type === "followUp7" ? "First" : "Second"} follow-up · </b>
                            <button type="button" className="link" onClick={() => openJob(a.id)}>
                              {a.company}
                            </button>
                            <div className="s">
                              {a.role} · {r.status === "done" ? "done" : `due ${formatDay(effectiveDue(r))}`}
                            </div>
                          </div>
                          <div className="acts">
                            {r.status === "done" ? (
                              <button type="button" className="btn sm ghost" onClick={() => db.reminders.put({ ...r, status: "pending", doneAt: undefined, updatedAt: nowIso() })}>
                                Reopen
                              </button>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  className="btn sm"
                                  onClick={async () => {
                                    const prev = await markDone(db, r.id);
                                    if (prev) toast("Marked as done.", () => restoreReminder(db, prev));
                                  }}
                                >
                                  Complete
                                </button>
                                <button type="button" className="btn sm" onClick={() => reschedule(r)}>
                                  +3 days
                                </button>
                              </>
                            )}
                            <button type="button" className="btn sm ghost" onClick={() => openJob(a.id)}>
                              Open job
                            </button>
                            <button type="button" className="btn sm ghost" onClick={() => remove(r)}>
                              Delete
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="empty" style={{ padding: "4px 0" }}>
                    None.
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
