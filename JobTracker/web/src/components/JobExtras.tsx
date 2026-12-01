"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useState, type FormEvent } from "react";
import { db } from "@/lib/db";
import { formatDay, nowIso, toDateKey } from "@/lib/dates";
import { usePrefs } from "@/lib/hooks";
import { useReminderContext } from "@/lib/reminderHooks";
import { addCustomReminder, effectiveDue } from "@/lib/reminders";
import { describe } from "@/lib/reminderText";
import type { Application } from "@/lib/types";
import { useToast } from "./Toast";

/** Tasks, a custom reminder and the job's upcoming reminders, in the job drawer (PRD modules 4 and 5). */
export function JobExtras({ app }: { app: Application }) {
  const prefs = usePrefs();
  const toast = useToast();
  const ctx = useReminderContext();
  const tasks = useLiveQuery(() => db.tasks.where("applicationId").equals(app.id).toArray(), [app.id]) ?? [];
  const reminders = useLiveQuery(() => db.reminders.where("applicationId").equals(app.id).filter((r) => r.status === "pending" || r.status === "snoozed").toArray(), [app.id]) ?? [];
  const [title, setTitle] = useState("");
  const [due, setDue] = useState("");
  const [note, setNote] = useState("");
  const [day, setDay] = useState("");

  const addTask = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await db.tasks.add({ id: crypto.randomUUID(), applicationId: app.id, title: title.trim(), dueAt: due || undefined, updatedAt: nowIso(), deleted: false, isSample: false });
    setTitle("");
    setDue("");
    toast("Task added.");
  };

  const addReminder = async (e: FormEvent) => {
    e.preventDefault();
    if (!note.trim() || !day) return;
    await addCustomReminder(db, { applicationId: app.id, targetType: "application", targetId: app.id, dayKey: day, note: note.trim(), prefs });
    setNote("");
    setDay("");
    toast(`Reminder set for ${formatDay(new Date(`${day}T00:00:00`))}.`);
  };

  const now = new Date();
  const upcoming = [...reminders].sort((a, b) => effectiveDue(a).getTime() - effectiveDue(b).getTime());

  return (
    <>
      <h3 style={{ marginTop: 18 }}>Tasks</h3>
      <ul className="chk">
        {tasks.map((t) => (
          <li key={t.id} className={t.doneAt ? "done" : ""}>
            <input
              type="checkbox"
              checked={Boolean(t.doneAt)}
              aria-label={t.title}
              onChange={(e) => db.tasks.update(t.id, { doneAt: e.target.checked ? nowIso() : undefined, updatedAt: nowIso() })}
              style={{ width: 20, minHeight: 20 }}
            />
            <span>
              {t.title}
              {t.dueAt ? ` · due ${formatDay(new Date(`${t.dueAt.slice(0, 10)}T00:00:00`))}` : ""}
            </span>
          </li>
        ))}
      </ul>
      <form onSubmit={addTask} className="inlineform" aria-label="Add a task">
        <input placeholder="Add a task, e.g. Send portfolio" aria-label="Task" value={title} onChange={(e) => setTitle(e.target.value)} />
        <input type="date" aria-label="Task due date" value={due} min={toDateKey(now)} onChange={(e) => setDue(e.target.value)} />
        <button type="submit" className="btn sm">
          Add
        </button>
      </form>

      <h3 style={{ marginTop: 18 }}>Reminders</h3>
      {upcoming.length ? (
        <ul className="chk">
          {upcoming.map((r) => (
            <li key={r.id}>
              <span>
                {describe(r, ctx, now).title} <span className="sub" style={{ fontSize: 13 }}>{formatDay(effectiveDue(r))}</span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="hint">No reminders pending.</p>
      )}
      <form onSubmit={addReminder} className="inlineform" aria-label="Remind me">
        <input placeholder="Remind me to…" aria-label="Reminder" value={note} onChange={(e) => setNote(e.target.value)} />
        <input type="date" aria-label="Reminder date" value={day} min={toDateKey(now)} onChange={(e) => setDay(e.target.value)} />
        <button type="submit" className="btn sm">
          Set
        </button>
      </form>
    </>
  );
}
