"use client";

import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { formatDay } from "@/lib/dates";
import { useApplications, usePrefs } from "@/lib/hooks";
import { STAGE_CLASS, todayTileStages } from "@/lib/stages";

/** Today (home). Milestone 1: stage tiles; due list, interviews and stats arrive in milestones 2–3. */
export default function TodayPage() {
  const apps = useApplications();
  const { followUpStage } = usePrefs();

  return (
    <section className="view">
      <PageHeader title="Good morning, Madhavi" sub={formatDay(new Date())} />
      {apps === undefined ? null : apps.length === 0 ? (
        <EmptyState title="Start your job search here" text="Add a job, install the extension, or load sample data to look around. Everything stays in this browser until you sign in." />
      ) : (
        <div className="stiles" aria-label="Applications by stage">
          {todayTileStages(followUpStage).map((s) => (
            <div key={s} className={`stile ${STAGE_CLASS[s]}`} data-testid={`tile-${s}`}>
              <i aria-hidden="true" />
              <b>{apps.filter((a) => a.stage === s).length}</b>
              <span>{s}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
