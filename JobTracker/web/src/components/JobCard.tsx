"use client";

import { useState, type KeyboardEvent } from "react";
import { updateApplication } from "@/lib/applications";
import { db } from "@/lib/db";
import { cardBadge, daysSinceApplied } from "@/lib/derived";
import { STAGE_CLASS } from "@/lib/stages";
import type { Application, Interview } from "@/lib/types";
import { SourceIcon } from "./SourceIcon";

/** Inline edit of company or role: Enter saves, Esc cancels (PRD). */
function InlineText({ app, field, className }: { app: Application; field: "company" | "role"; className: string }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(app[field]);
  const [error, setError] = useState("");
  const commit = async () => {
    const errs = await updateApplication(db, app.id, { [field]: value });
    if (errs[field]) {
      setError(errs[field] ?? "");
      return;
    }
    setEditing(false);
    setError("");
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    e.stopPropagation();
    if (e.key === "Enter") {
      e.preventDefault();
      void commit();
    } else if (e.key === "Escape") {
      setValue(app[field]);
      setEditing(false);
      setError("");
    }
  };
  if (editing) {
    return (
      <span onPointerDown={(e) => e.stopPropagation()} onClick={(e) => e.stopPropagation()}>
        <input className="inl" aria-label={field === "company" ? "Company" : "Role"} autoFocus value={value} onChange={(e) => setValue(e.target.value)} onKeyDown={onKey} onBlur={() => (error ? undefined : void commit())} />
        {error && (
          <span className="err" role="alert">
            {error}
          </span>
        )}
      </span>
    );
  }
  const Tag = field === "company" ? "b" : "div";
  return (
    <Tag
      className={className}
      title={`${app[field]} (click to edit)`}
      onClick={(e) => {
        e.stopPropagation();
        setValue(app[field]);
        setEditing(true);
      }}
    >
      {field === "company" && app.priority === 3 ? "★ " : ""}
      {app[field]}
    </Tag>
  );
}

/** Card: company, role, resume tag, days since applied, source icon, link icon, next-reminder badge, stage-colour left border (C1). */
export function JobCard({ app, interviews, today }: { app: Application; interviews: Interview[]; today: Date }) {
  const days = daysSinceApplied(app, today);
  const badge = cardBadge(app, interviews, today);
  return (
    <div className={`kc ${STAGE_CLASS[app.stage]}`} data-id={app.id} data-testid="card">
      {app.url && (
        <a className="lk" href={app.url} target="_blank" rel="noopener noreferrer" aria-label={`Open ${app.source} posting`} title={`Open ${app.source} posting`} onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
          </svg>
        </a>
      )}
      <InlineText app={app} field="company" className="co" />
      <InlineText app={app} field="role" className="r" />
      <div className="m" style={{ marginBottom: 6 }}>
        {app.resume && <span className="cv">{app.resume}</span>}
        {days !== null && <span>Applied {days === 0 ? "today" : `${days} d ago`}</span>}
      </div>
      <div className="m">
        <SourceIcon source={app.source} />
        {badge && <span className={`chip ${badge.cls}`}>{badge.text}</span>}
      </div>
    </div>
  );
}
