"use client";

import { useMemo, useState, type FormEvent } from "react";
import { LoadSampleWorkspaceButton } from "@/components/LoadSampleWorkspaceButton";
import { PageHeader } from "@/components/PageHeader";
import { useToast } from "@/components/Toast";
import { db } from "@/lib/db";
import { nowIso } from "@/lib/dates";
import { useGoals } from "@/lib/hooks";
import type { Goal } from "@/lib/types";

type GoalForm = { title: string; progress: string; target: string; unit: string };
const EMPTY_FORM: GoalForm = { title: "", progress: "0", target: "1", unit: "steps" };

function goalProgress(goal: Goal) {
  const target = Math.max(1, goal.target ?? 1);
  const progress = Math.max(0, Math.min(target, goal.progress ?? (goal.done ? target : 0)));
  return { target, progress, percent: Math.round((progress / target) * 100) };
}

export default function GoalsPage() {
  const goals = useGoals();
  const toast = useToast();
  const [form, setForm] = useState<GoalForm>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const completed = useMemo(() => (goals ?? []).filter((goal) => goalProgress(goal).percent === 100).length, [goals]);
  const editing = goals?.find((goal) => goal.id === editingId);

  function startEdit(goal: Goal) {
    const value = goalProgress(goal);
    setEditingId(goal.id);
    setForm({ title: goal.title, progress: String(value.progress), target: String(value.target), unit: goal.unit ?? "steps" });
  }

  function clearForm() {
    setEditingId(null);
    setForm(EMPTY_FORM);
  }

  async function saveGoal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = form.title.trim();
    const target = Number(form.target);
    const progress = Number(form.progress);
    const unit = form.unit.trim() || "steps";
    if (!title || !Number.isFinite(target) || target < 1 || !Number.isFinite(progress) || progress < 0) return;
    const values = { title, target, progress: Math.min(progress, target), unit, done: progress >= target, automatic: false, deleted: false, updatedAt: nowIso() };
    if (editing) {
      await db.goals.update(editing.id, values);
      toast("Goal updated.");
    } else {
      await db.goals.add({ ...values, id: crypto.randomUUID(), isSample: false });
      toast("Goal added.");
    }
    clearForm();
  }

  async function setProgress(goal: Goal, progress: number) {
    const { target } = goalProgress(goal);
    const next = Math.max(0, Math.min(target, progress));
    await db.goals.update(goal.id, { progress: next, target, done: next >= target, updatedAt: nowIso() });
  }

  async function removeGoal(goal: Goal) {
    await db.goals.delete(goal.id);
    if (editingId === goal.id) clearForm();
    toast("Goal removed.");
  }

  return (
    <section className="view feature-page">
      <PageHeader title="My Goals" sub="Set achievable milestones for your QA job search and track your progress.">
        {goals?.length === 0 && <LoadSampleWorkspaceButton />}
      </PageHeader>
      <div className="tiles">
        <div className="card tile"><span>Active goals</span><div className="n">{(goals?.length ?? 0) - completed}</div></div>
        <div className="card tile"><span>Completed</span><div className="n">{completed}</div></div>
      </div>

      <section className="card feature-form-card">
        <h2>{editing ? "Edit goal" : "Add a goal"}</h2>
        <form className="fgrid" onSubmit={saveGoal}>
          <label className="full">
            Goal
            <input required maxLength={160} placeholder="e.g. Complete 3 QA architect practice sessions" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} />
          </label>
          <label>
            Progress
            <input required type="number" min={0} step={1} value={form.progress} onChange={(event) => setForm({ ...form, progress: event.target.value })} />
          </label>
          <label>
            Target
            <input required type="number" min={1} step={1} value={form.target} onChange={(event) => setForm({ ...form, target: event.target.value })} />
          </label>
          <label>
            Unit
            <input maxLength={40} placeholder="sessions, applications…" value={form.unit} onChange={(event) => setForm({ ...form, unit: event.target.value })} />
          </label>
          <div className="feature-form-actions full">
            <button type="submit" className="btn pri">{editing ? "Save changes" : "Add goal"}</button>
            {editing && <button type="button" className="btn" onClick={clearForm}>Cancel</button>}
          </div>
        </form>
      </section>

      <section className="goal-list" aria-label="Your goals">
        {goals === undefined ? <div className="card emptyc"><p className="empty">Loading goals…</p></div> : goals.length === 0 ? (
          <div className="card emptyc"><h2>No goals yet</h2><p className="sub">Create a goal above or use the sample-data button to explore QA job-search milestones.</p></div>
        ) : goals.map((goal) => {
          const value = goalProgress(goal);
          return (
            <article className="card goal-card" key={goal.id}>
              <div className="feature-list-head">
                <div><h3>{goal.title}</h3><p className="hint">{goal.isSample ? "QA sample goal" : "Personal goal"}</p></div>
                <span className={`chip${value.percent === 100 ? " gr" : ""}`}>{value.percent === 100 ? "Complete" : "In progress"}</span>
              </div>
              <progress max={value.target} value={value.progress} aria-label={`${goal.title} progress`} />
              <div className="goal-progress-label"><span>{value.progress} / {value.target} {goal.unit ?? "steps"}</span><strong>{value.percent}%</strong></div>
              <div className="feature-row-actions">
                <button type="button" className="btn sm" disabled={value.progress >= value.target} onClick={() => setProgress(goal, value.progress + 1)}>+1 progress</button>
                <button type="button" className="btn sm" onClick={() => startEdit(goal)}>Edit</button>
                <button type="button" className="btn sm" onClick={() => removeGoal(goal)}>Remove</button>
              </div>
            </article>
          );
        })}
      </section>
    </section>
  );
}
