"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { db } from "@/lib/db";
import { nowIso } from "@/lib/dates";
import { useDue } from "@/lib/reminderHooks";
import { describe } from "@/lib/reminderText";
import { useAppUI } from "./AppUI";
import { ReminderItem } from "./ReminderItem";

/** "Due today and overdue" on Today, plus open tasks without a due date. */
export function DueCard() {
  const { due, ctx, now } = useDue();
  const { openJob } = useAppUI();
  const openTasks = useLiveQuery(() => db.tasks.filter((t) => !t.doneAt && !t.dueAt).toArray(), []) ?? [];
  return (
    <div className="card">
      <h2>Due today and overdue</h2>
      <ul className="due" aria-label="Due today and overdue">
        {due.length ? due.map((r) => <ReminderItem key={r.id} r={r} view={describe(r, ctx, now)} />) : <li className="empty">All clear for today. Nice work.</li>}
      </ul>
      {openTasks.length > 0 && (
        <>
          <h3 style={{ marginTop: 14 }}>Open tasks</h3>
          <ul className="due">
            {openTasks.map((t) => {
              const app = t.applicationId ? ctx.apps.get(t.applicationId) : undefined;
              return (
                <li key={t.id}>
                  <span className="dot mg" />
                  <div>
                    <b>Task · {t.title}</b>
                    {app && (
                      <>
                        {" · "}
                        <button type="button" className="link" onClick={() => openJob(app.id)}>
                          {app.company}
                        </button>
                      </>
                    )}
                    <div className="s">{t.detail ?? ""}</div>
                  </div>
                  <div className="acts">
                    <button type="button" className="btn sm" onClick={() => db.tasks.update(t.id, { doneAt: nowIso(), updatedAt: nowIso() })}>
                      Done
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
