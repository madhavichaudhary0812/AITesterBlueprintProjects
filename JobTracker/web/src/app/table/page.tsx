"use client";

import { useMemo, useState } from "react";
import { useAppUI } from "@/components/AppUI";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { SourceIcon } from "@/components/SourceIcon";
import { db } from "@/lib/db";
import { formatShort } from "@/lib/dates";
import { daysBetween, daysInStage, nextFollowUp } from "@/lib/derived";
import { useApplications, useStageEvents } from "@/lib/hooks";
import { applicationsCsv, download, makeBackup } from "@/lib/importExport";
import { STAGE_CLASS } from "@/lib/stages";
import { STAGES, type Application } from "@/lib/types";

type SortKey = "company" | "role" | "stage" | "source" | "applied" | "days";

export default function TablePage() {
  const apps = useApplications();
  const events = useStageEvents();
  const { query, setQuery, stageFilter, setStageFilter, openJob } = useAppUI();
  const [work, setWork] = useState("");
  const [emp, setEmp] = useState("");
  const [range, setRange] = useState("");
  const [priority, setPriority] = useState("");
  const [source, setSource] = useState("");
  const [resume, setResume] = useState("");
  const [followDue, setFollowDue] = useState(false);
  const [sortKey, setSortKey] = useState<SortKey>("applied");
  const [dir, setDir] = useState<1 | -1>(-1);
  const today = useMemo(() => new Date(), []);

  const all = apps ?? [];
  const sources = [...new Set(all.map((a) => a.source))].sort();
  const resumes = [...new Set(all.map((a) => a.resume).filter((r): r is string => Boolean(r)))].sort();

  const rows = all.filter((a) => {
    const q = query.trim().toLowerCase();
    if (q && !`${a.company} ${a.role} ${a.source}`.toLowerCase().includes(q)) return false;
    if (stageFilter && a.stage !== stageFilter) return false;
    if (work && a.locationType !== work) return false;
    if (emp && a.employmentType !== emp) return false;
    if (priority && a.priority !== Number(priority)) return false;
    if (source && a.source !== source) return false;
    if (resume && a.resume !== resume) return false;
    if (range && (!a.appliedAt || daysBetween(new Date(a.appliedAt), today) > Number(range))) return false;
    if (followDue) {
      const f = nextFollowUp(a, today);
      if (!f || daysBetween(today, f) > 0) return false;
    }
    return true;
  });

  const val = (a: Application): string | number => {
    switch (sortKey) {
      case "company":
        return a.company.toLowerCase();
      case "role":
        return a.role.toLowerCase();
      case "stage":
        return STAGES.indexOf(a.stage);
      case "source":
        return a.source;
      case "applied":
        return a.appliedAt ?? "";
      case "days":
        return daysInStage(a, events, today);
    }
  };
  rows.sort((x, y) => (val(x) > val(y) ? 1 : val(x) < val(y) ? -1 : 0) * dir);

  const header = (k: SortKey | "", label: string, num = false) => (
    <th className={num ? "num" : undefined} aria-sort={k && sortKey === k ? (dir > 0 ? "ascending" : "descending") : undefined}>
      {k ? (
        <button
          type="button"
          onClick={() => {
            setDir(sortKey === k ? ((-dir) as 1 | -1) : 1);
            setSortKey(k);
          }}
        >
          {label}
          {sortKey === k ? (dir > 0 ? " ↑" : " ↓") : ""}
        </button>
      ) : (
        label
      )}
    </th>
  );

  const stamp = new Date().toISOString().slice(0, 10);

  return (
    <section className="view">
      <PageHeader title="All applications" sub={apps ? `${rows.length} of ${all.length} applications · click a row for details` : ""}>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="btn" onClick={() => download(`job-tracker-${stamp}.csv`, applicationsCsv(rows), "text/csv;charset=utf-8")}>
            Download CSV
          </button>
          <button type="button" className="btn" onClick={async () => download(`job-tracker-backup-${stamp}.json`, JSON.stringify(await makeBackup(db), null, 1), "application/json")}>
            Download JSON backup
          </button>
        </div>
      </PageHeader>
      {apps && all.length === 0 ? (
        <EmptyState title="Start your job search here" text="Add a job, install the extension, or load sample data to look around. Everything stays in this browser until you sign in." />
      ) : (
        <>
          <div className="filters">
            <input id="tq" type="search" placeholder="Filter by company, role or source" aria-label="Filter table" value={query} onChange={(e) => setQuery(e.target.value)} />
            <select aria-label="Stage filter" value={stageFilter} onChange={(e) => setStageFilter(e.target.value as typeof stageFilter)}>
              <option value="">All stages</option>
              {STAGES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <select aria-label="Work mode filter" value={work} onChange={(e) => setWork(e.target.value)}>
              <option value="">Any work mode</option>
              <option>Remote</option>
              <option>Hybrid</option>
              <option>On-site</option>
            </select>
            <select aria-label="Employment type filter" value={emp} onChange={(e) => setEmp(e.target.value)}>
              <option value="">Any type</option>
              <option>Full-time</option>
              <option>Contract</option>
              <option>Internship</option>
              <option>Part-time</option>
            </select>
            <select aria-label="Priority filter" value={priority} onChange={(e) => setPriority(e.target.value)}>
              <option value="">Any priority</option>
              <option value="3">★★★ High</option>
              <option value="2">★★ Medium</option>
              <option value="1">★ Low</option>
            </select>
            <select aria-label="Source filter" value={source} onChange={(e) => setSource(e.target.value)}>
              <option value="">Any source</option>
              {sources.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <select aria-label="Resume filter" value={resume} onChange={(e) => setResume(e.target.value)}>
              <option value="">Any resume</option>
              {resumes.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <select aria-label="Applied date range" value={range} onChange={(e) => setRange(e.target.value)}>
              <option value="">Any time</option>
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
              <option value="90">Last 90 days</option>
            </select>
            <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <input type="checkbox" checked={followDue} onChange={(e) => setFollowDue(e.target.checked)} style={{ width: 20, minHeight: 20 }} />
              Follow-up due
            </label>
          </div>
          <div className="scroll">
            <table className="stack" aria-label="Applications">
              <thead>
                <tr>
                  {header("company", "Company")}
                  {header("role", "Role")}
                  {header("stage", "Stage")}
                  {header("source", "Source")}
                  {header("applied", "Applied", true)}
                  {header("days", "Days in stage", true)}
                  {header("", "Next action")}
                </tr>
              </thead>
              <tbody>
                {rows.map((a) => (
                  <tr key={a.id} className="click" tabIndex={0} onClick={() => openJob(a.id)} onKeyDown={(e) => e.key === "Enter" && openJob(a.id)}>
                    <td data-l="Company">
                      <b>{a.company}</b>
                    </td>
                    <td data-l="Role">{a.role}</td>
                    <td data-l="Stage">
                      <span className={`chip ${STAGE_CLASS[a.stage]}`}>{a.stage}</span>
                    </td>
                    <td data-l="Source">
                      <SourceIcon source={a.source} /> {a.source}
                    </td>
                    <td className="num" data-l="Applied">
                      {a.appliedAt ? formatShort(new Date(a.appliedAt)) : "–"}
                    </td>
                    <td className="num" data-l="Days in stage">
                      {daysInStage(a, events, today)}
                    </td>
                    <td data-l="Next action">{a.nextAction ?? a.reason ?? ""}</td>
                  </tr>
                ))}
                {!rows.length && (
                  <tr>
                    <td colSpan={7} className="empty">
                      No applications match these filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
