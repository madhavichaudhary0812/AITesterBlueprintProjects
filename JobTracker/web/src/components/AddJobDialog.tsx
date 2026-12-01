"use client";

import { useState, type FormEvent } from "react";
import { createApplication, deleteApplication, findDuplicate, hasErrors, validateApplication, type ApplicationInput } from "@/lib/applications";
import { db } from "@/lib/db";
import { useApplications, useResumeLabels } from "@/lib/hooks";
import { needsLogin, SOURCE_NAMES, sourceFromUrl } from "@/lib/sources";
import type { Application, EmploymentType, LocationType, StageName } from "@/lib/types";
import { Modal } from "./Modal";
import { SourceIcon } from "./SourceIcon";
import { useToast } from "./Toast";

const ROUNDS = ["HR screen", "Technical", "Manager", "Final"];

interface Form {
  url: string;
  company: string;
  role: string;
  source: string;
  stage: StageName;
  locationType: LocationType;
  employmentType: EmploymentType;
  resume: string;
  salaryText: string;
  deadline: string;
  round: string;
  when: string;
}

const EMPTY: Form = { url: "", company: "", role: "", source: "LinkedIn", stage: "Wishlist", locationType: "Remote", employmentType: "Full-time", resume: "", salaryText: "", deadline: "", round: "HR screen", when: "" };

/** "Add a job" form from the prototype. Only company and role are required. */
export function AddJobDialog({ open, onClose, onOpenJob }: { open: boolean; onClose: () => void; onOpenJob: (id: string) => void }) {
  return (
    <Modal open={open} onClose={onClose} label="Add a job" id="addDlg">
      <AddJobForm onClose={onClose} onOpenJob={onOpenJob} />
    </Modal>
  );
}

function AddJobForm({ onClose, onOpenJob }: { onClose: () => void; onOpenJob: (id: string) => void }) {
  const apps = useApplications() ?? [];
  const resumes = useResumeLabels();
  const toast = useToast();
  const [f, setF] = useState<Form>(EMPTY);
  const [dup, setDup] = useState<Application | null>(null);
  const [error, setError] = useState("");
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }));
  const detected = f.url.trim() ? sourceFromUrl(f.url.trim()) : null;

  const onUrl = (url: string) => {
    setF((x) => ({ ...x, url, source: url.trim() ? sourceFromUrl(url.trim()) : x.source }));
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setDup(null);
    setError("");
    const input: ApplicationInput = {
      company: f.company,
      role: f.role,
      url: f.url.trim() || undefined,
      source: f.source,
      stage: f.stage,
      locationType: f.locationType,
      employmentType: f.employmentType,
      resume: f.resume.trim() || undefined,
      salaryText: f.salaryText.trim() || undefined,
      deadline: f.deadline || undefined,
    };
    const errors = validateApplication(input);
    if (hasErrors(errors)) {
      setError(Object.values(errors).join(". "));
      return;
    }
    const existing = findDuplicate(apps, f.company, f.role);
    if (existing) {
      setDup(existing);
      return;
    }
    const { app, interview } = await createApplication(db, input, f.when ? { interview: { round: f.round, startsAt: new Date(f.when).toISOString() } } : {});
    onClose();
    toast(`${app.company} added to ${app.stage}${interview ? " with an interview round" : ""}.`, async () => {
      await deleteApplication(db, app.id);
    });
  };

  return (
    <form id="addF" onSubmit={submit}>
      <h2>Add a job</h2>
      <p className="hint">
        Only company and role are required. Press <kbd>N</kbd> any time.
      </p>
      <div className="fgrid">
        <label className="full">
          Job link
          <input id="fUrl" type="url" placeholder="Paste a LinkedIn, Naukri, Greenhouse… link" value={f.url} onChange={(e) => onUrl(e.target.value)} />
        </label>
        <label>
          Company *
          <input id="fCo" required value={f.company} onChange={(e) => set("company", e.target.value)} />
        </label>
        <label>
          Role *
          <input id="fRole" required value={f.role} onChange={(e) => set("role", e.target.value)} />
        </label>
        <label>
          Source
          <select id="fSrc" value={f.source} onChange={(e) => set("source", e.target.value)}>
            {SOURCE_NAMES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          Stage
          <select id="fSt" value={f.stage} onChange={(e) => set("stage", e.target.value as StageName)}>
            <option>Wishlist</option>
            <option>Applied</option>
          </select>
        </label>
        <label>
          Work mode
          <select id="fLoc" value={f.locationType} onChange={(e) => set("locationType", e.target.value as LocationType)}>
            <option>Remote</option>
            <option>Hybrid</option>
            <option>On-site</option>
          </select>
        </label>
        <label>
          Employment type
          <select id="fEmp" value={f.employmentType} onChange={(e) => set("employmentType", e.target.value as EmploymentType)}>
            <option>Full-time</option>
            <option>Contract</option>
            <option>Internship</option>
            <option>Part-time</option>
          </select>
        </label>
        <label>
          Resume used
          <input id="fCv" list="cvList" placeholder="Pick or type" value={f.resume} onChange={(e) => set("resume", e.target.value)} />
        </label>
        <label>
          Salary
          <input id="fSal" placeholder="₹25–30 LPA or $150–180K" value={f.salaryText} onChange={(e) => set("salaryText", e.target.value)} />
        </label>
        <label>
          Apply by
          <input id="fDl" type="date" value={f.deadline} onChange={(e) => set("deadline", e.target.value)} />
        </label>
        <details className="more">
          <summary>Add an interview round</summary>
          <div className="fgrid" style={{ marginBottom: 0 }}>
            <label>
              Round
              <select id="fRound" value={f.round} onChange={(e) => set("round", e.target.value)}>
                {ROUNDS.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </label>
            <label>
              Date and time
              <input id="fWhen" type="datetime-local" value={f.when} onChange={(e) => set("when", e.target.value)} />
            </label>
          </div>
        </details>
      </div>
      <datalist id="cvList">
        {resumes.map((r) => (
          <option key={r} value={r} />
        ))}
      </datalist>
      <p className="hint" id="fMsg" aria-live="polite">
        {dup ? (
          <>
            You already saved {dup.company} · {dup.role} ({dup.stage}). Change the role or open the existing job.{" "}
            <button
              type="button"
              className="link"
              onClick={() => {
                onClose();
                onOpenJob(dup.id);
              }}
            >
              Open the existing job
            </button>
          </>
        ) : error ? (
          <span className="rd">{error}</span>
        ) : detected ? (
          <>
            Source detected: <SourceIcon source={detected} /> <b>{detected}</b>.{" "}
            {needsLogin(detected) ? "LinkedIn needs a login, so the app can’t read the page. Use the extension, or fill in the details." : ""}
          </>
        ) : null}
      </p>
      <div style={{ display: "flex", gap: 8, justifyContent: "end", marginTop: 12 }}>
        <button className="btn ghost" type="button" onClick={onClose}>
          Cancel
        </button>
        <button className="btn pri" type="submit">
          Save job
        </button>
      </div>
    </form>
  );
}
