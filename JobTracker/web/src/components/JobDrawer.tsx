"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { deleteApplication, moveApplication, restoreApplication, undoMove, updateApplication, type FieldErrors } from "@/lib/applications";
import { db } from "@/lib/db";
import { formatDay, toDateKey } from "@/lib/dates";
import { usePrefs, useResumeLabels } from "@/lib/hooks";
import { CLOSED_STAGES } from "@/lib/stages";
import { SOURCE_NAMES } from "@/lib/sources";
import type { Application, EmploymentType, LocationType, Priority, StageName } from "@/lib/types";
import { ConfirmDialog } from "./ConfirmDialog";
import { JobExtras } from "./JobExtras";
import { SourceIcon } from "./SourceIcon";
import { useToast } from "./Toast";

/** Side panel with every field, stage history timeline and notes (PRD "Application detail"). */
export function JobDrawer({ id, onClose }: { id: string | null; onClose: () => void }) {
  const app = useLiveQuery(() => (id ? db.applications.get(id) : undefined), [id]);
  const open = Boolean(id && app);
  return (
    <aside className={`drawer${open ? " on" : ""}`} aria-label="Application details" aria-hidden={!open} inert={!open}>
      {app && <DrawerBody key={app.id} app={app} onClose={onClose} />}
    </aside>
  );
}

interface FormState {
  company: string;
  role: string;
  url: string;
  source: string;
  locationType: LocationType;
  city: string;
  employmentType: EmploymentType;
  appliedAt: string;
  deadline: string;
  priority: Priority;
  salaryMin: string;
  salaryMax: string;
  salaryText: string;
  expectedCtc: string;
  offeredCtc: string;
  noticePeriod: string;
  referral: string;
  resume: string;
  tags: string;
  nextAction: string;
  offerReplyBy: string;
  reason: string;
  notes: string;
}

const toForm = (a: Application): FormState => ({
  company: a.company,
  role: a.role,
  url: a.url ?? "",
  source: a.source,
  locationType: a.locationType,
  city: a.city ?? "",
  employmentType: a.employmentType,
  appliedAt: a.appliedAt ? toDateKey(new Date(a.appliedAt)) : "",
  deadline: a.deadline ?? "",
  priority: a.priority,
  salaryMin: a.salaryMin?.toString() ?? "",
  salaryMax: a.salaryMax?.toString() ?? "",
  salaryText: a.salaryText ?? "",
  expectedCtc: a.expectedCtc ?? "",
  offeredCtc: a.offeredCtc ?? "",
  noticePeriod: a.noticePeriod ?? "",
  referral: a.referral ?? "",
  resume: a.resume ?? "",
  tags: a.tags.join(", "),
  nextAction: a.nextAction ?? "",
  offerReplyBy: a.offerReplyBy ?? "",
  reason: a.reason ?? "",
  notes: a.notes ?? "",
});

const opt = (v: string) => (v.trim() ? v.trim() : undefined);
const num = (v: string) => (v.trim() === "" ? undefined : Number(v));

function fromForm(f: FormState, original: Application): Partial<Application> {
  const sameDay = original.appliedAt && toDateKey(new Date(original.appliedAt)) === f.appliedAt;
  return {
    company: f.company,
    role: f.role,
    url: opt(f.url),
    source: f.source,
    locationType: f.locationType,
    city: opt(f.city),
    employmentType: f.employmentType,
    appliedAt: f.appliedAt ? (sameDay ? original.appliedAt : new Date(`${f.appliedAt}T12:00:00`).toISOString()) : undefined,
    deadline: opt(f.deadline),
    priority: f.priority,
    salaryMin: num(f.salaryMin),
    salaryMax: num(f.salaryMax),
    salaryText: opt(f.salaryText),
    expectedCtc: opt(f.expectedCtc),
    offeredCtc: opt(f.offeredCtc),
    noticePeriod: opt(f.noticePeriod),
    referral: opt(f.referral),
    resume: opt(f.resume),
    tags: f.tags.split(",").map((t) => t.trim()).filter(Boolean),
    nextAction: opt(f.nextAction),
    offerReplyBy: opt(f.offerReplyBy),
    reason: opt(f.reason),
    notes: opt(f.notes),
  };
}

function DrawerBody({ app, onClose }: { app: Application; onClose: () => void }) {
  const toast = useToast();
  const { followUpStage } = usePrefs();
  const resumes = useResumeLabels();
  const [f, setF] = useState<FormState>(() => toForm(app));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [confirmDelete, setConfirmDelete] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF((x) => ({ ...x, [k]: v }));

  useEffect(() => closeRef.current?.focus(), []);

  const timeline = useLiveQuery(async () => {
    const [stages, acts, ivs] = await Promise.all([
      db.stageEvents.where("applicationId").equals(app.id).toArray(),
      db.activityEvents.where("applicationId").equals(app.id).toArray(),
      db.interviews.where("applicationId").equals(app.id).toArray(),
    ]);
    return [
      ...stages.filter((s) => s.fromStage !== null).map((s) => ({ at: s.changedAt, text: `Moved to ${s.toStage}` })),
      ...stages.filter((s) => s.fromStage === null).map((s) => ({ at: s.changedAt, text: `Added to ${s.toStage}` })),
      ...acts.filter((a) => a.kind !== "created").map((a) => ({ at: a.at, text: a.detail })),
      ...ivs.map((v) => ({ at: v.startsAt, text: `${v.round} interview` })),
    ].sort((x, y) => x.at.localeCompare(y.at));
  }, [app.id, app.updatedAt]);

  const stages: StageName[] = ["Wishlist", "Applied", ...(followUpStage || app.stage === "Follow-up" ? (["Follow-up"] as StageName[]) : []), "Screening", "Interviewing", "Offer", ...CLOSED_STAGES];

  const save = async (e: FormEvent) => {
    e.preventDefault();
    const errs = await updateApplication(db, app.id, fromForm(f, app));
    setErrors(errs);
    if (!Object.keys(errs).length) toast("Changes saved.");
  };

  const onStage = async (to: StageName) => {
    const prev = await moveApplication(db, app.id, to);
    if (prev) toast(`${app.company} moved to ${to}.`, () => undoMove(db, prev));
  };

  const onDelete = async () => {
    const bundle = await deleteApplication(db, app.id);
    onClose();
    if (bundle) toast(`${app.company} deleted.`, () => restoreApplication(db, bundle));
  };

  const field = (k: keyof FormState, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className={props.className}>
      {label}
      <input {...props} className={undefined} value={f[k] as string} onChange={(e) => set(k, e.target.value as never)} aria-invalid={Boolean(errors[k as keyof Application])} />
      {errors[k as keyof Application] && <span className="err">{errors[k as keyof Application]}</span>}
    </label>
  );

  return (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 22 }}>{app.company}</h2>
          <p className="sub">{app.role}</p>
        </div>
        <button ref={closeRef} type="button" className="btn sm" onClick={onClose}>
          Close
        </button>
      </div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 10 }}>
        {app.url ? (
          <a className="btn sm" href={app.url} target="_blank" rel="noopener noreferrer">
            <SourceIcon source={app.source} /> Open {app.source} posting
          </a>
        ) : (
          <span className="btn sm" style={{ cursor: "default" }}>
            <SourceIcon source={app.source} /> {app.source}
          </span>
        )}
        <button type="button" className="btn sm danger" onClick={() => setConfirmDelete(true)}>
          Delete
        </button>
      </div>
      <label style={{ marginTop: 14 }}>
        Stage
        <select value={app.stage} onChange={(e) => onStage(e.target.value as StageName)}>
          {stages.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </label>

      <form onSubmit={save} noValidate aria-label="Edit job">
        <div className="fgrid">
          {field("company", "Company *")}
          {field("role", "Role *")}
          {field("url", "Job link", { type: "url", className: "full" })}
          <label>
            Source
            <select value={f.source} onChange={(e) => set("source", e.target.value)}>
              {SOURCE_NAMES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            Priority
            <select value={f.priority} onChange={(e) => set("priority", Number(e.target.value) as Priority)}>
              <option value={1}>★ Low</option>
              <option value={2}>★★ Medium</option>
              <option value={3}>★★★ High</option>
            </select>
          </label>
          <label>
            Work mode
            <select value={f.locationType} onChange={(e) => set("locationType", e.target.value as LocationType)}>
              <option>Remote</option>
              <option>Hybrid</option>
              <option>On-site</option>
            </select>
          </label>
          {field("city", "City")}
          <label>
            Employment type
            <select value={f.employmentType} onChange={(e) => set("employmentType", e.target.value as EmploymentType)}>
              <option>Full-time</option>
              <option>Contract</option>
              <option>Internship</option>
              <option>Part-time</option>
            </select>
          </label>
          {field("appliedAt", "Applied", { type: "date" })}
          {field("deadline", "Apply by", { type: "date" })}
          {field("salaryText", "Salary", { placeholder: "₹25–30 LPA or $150–180K" })}
          {field("salaryMin", "Salary minimum", { type: "number", min: 0 })}
          {field("salaryMax", "Salary maximum", { type: "number", min: 0 })}
          {field("expectedCtc", "Expected CTC")}
          {field("offeredCtc", "Offered CTC")}
          {field("noticePeriod", "Notice period")}
          {field("referral", "Referral")}
          <label>
            Resume used
            <input list="cvListD" value={f.resume} onChange={(e) => set("resume", e.target.value)} placeholder="Pick or type" />
          </label>
          {field("tags", "Tags", { placeholder: "Comma separated" })}
          {field("nextAction", "Next action")}
          {field("offerReplyBy", "Offer reply by", { type: "date" })}
          {field("reason", "Reason")}
          <label className="full">
            Notes
            <textarea placeholder="Anything worth remembering" value={f.notes} onChange={(e) => set("notes", e.target.value)} />
          </label>
        </div>
        <datalist id="cvListD">
          {resumes.map((r) => (
            <option key={r} value={r} />
          ))}
        </datalist>
        <button type="submit" className="btn pri">
          Save
        </button>
      </form>

      <JobExtras app={app} />

      <h3 style={{ marginTop: 18 }}>Activity timeline</h3>
      <ul className="tl">
        {(timeline ?? []).map((t, i) => (
          <li key={i}>
            {t.text} <span className="sub" style={{ fontSize: 13 }}>{formatDay(new Date(t.at))}</span>
          </li>
        ))}
      </ul>

      <ConfirmDialog
        open={confirmDelete}
        title={`Delete ${app.company}?`}
        body={`${app.role} and its history will be removed. You can undo for 5 seconds.`}
        buttons={[{ label: "Keep it" }, { label: "Delete", primary: true, onClick: onDelete }]}
        onClose={() => setConfirmDelete(false)}
      />
    </>
  );
}
