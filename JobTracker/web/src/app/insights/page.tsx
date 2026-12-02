"use client";

import Link from "next/link";
import { LoadSampleWorkspaceButton } from "@/components/LoadSampleWorkspaceButton";
import { PageHeader } from "@/components/PageHeader";
import { useApplications, useInterviews, useOffers, useStageEvents } from "@/lib/hooks";
import { STAGE_CLASS } from "@/lib/stages";
import { STAGES } from "@/lib/types";

const REPLIED_STAGES = new Set(["Screening", "Interviewing", "Offer", "Accepted", "Rejected"]);
const INTERVIEW_STAGES = new Set(["Interviewing", "Offer", "Accepted"]);
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export default function InsightsPage() {
  const applications = useApplications();
  const events = useStageEvents().filter((event) => !event.deleted);
  const interviews = useInterviews().filter((interview) => !interview.deleted);
  const offers = useOffers() ?? [];
  const apps = applications ?? [];
  const applied = apps.filter((app) => Boolean(app.appliedAt));
  const repliedIds = new Set(events.filter((event) => REPLIED_STAGES.has(event.toStage)).map((event) => event.applicationId));
  const interviewedIds = new Set([
    ...events.filter((event) => INTERVIEW_STAGES.has(event.toStage)).map((event) => event.applicationId),
    ...interviews.map((interview) => interview.applicationId),
  ]);
  const replies = applied.filter((app) => repliedIds.has(app.id)).length;
  const responseRate = applied.length ? Math.round((replies / applied.length) * 100) : 0;
  const months = Array.from({ length: 6 }, (_, index) => {
    const date = new Date();
    date.setDate(1);
    date.setMonth(date.getMonth() - (5 - index));
    const count = applied.filter((app) => {
      const appliedAt = new Date(app.appliedAt ?? "");
      return appliedAt.getFullYear() === date.getFullYear() && appliedAt.getMonth() === date.getMonth();
    }).length;
    return { label: MONTHS[date.getMonth()], count };
  });
  const maxMonth = Math.max(1, ...months.map((month) => month.count));
  const stageCounts = STAGES.map((stage) => ({ stage, count: apps.filter((app) => app.stage === stage).length }));

  return (
    <section className="view feature-page">
      <PageHeader title="Insights" sub="Understand your QA job-search pipeline and spot where to focus next.">
        {apps.length === 0 && <LoadSampleWorkspaceButton />}
      </PageHeader>
      {applications === undefined ? <p className="empty">Loading your application insights…</p> : apps.length === 0 ? (
        <div className="card emptyc"><h2>No application data yet</h2><p className="sub">Add applications or load the QA sample workspace to see pipeline trends.</p></div>
      ) : (
        <>
          <div className="tiles">
            <div className="card tile"><span>Applications sent</span><div className="n">{applied.length}</div></div>
            <div className="card tile"><span>Replies received</span><div className="n">{replies}</div></div>
            <div className="card tile"><span>Roles with interviews</span><div className="n">{interviewedIds.size}</div><p className="hint">{interviews.length} rounds logged</p></div>
            <div className="card tile"><span>Offers tracked</span><div className="n">{offers.length}</div></div>
            <div className="card tile"><span>Response rate</span><div className="n">{responseRate}%</div></div>
          </div>

          <div className="grid2 insights-grid">
            <section className="card insights-panel">
              <div className="feature-list-head"><div><h2>Application activity</h2><p className="hint">Applications submitted in the last six months</p></div></div>
              <div className="month-chart" role="img" aria-label="Applications submitted by month">
                {months.map((month) => (
                  <div className="month-bar" key={`${month.label}-${month.count}`}>
                    <strong>{month.count}</strong>
                    <div className="month-bar-track"><i style={{ height: `${Math.max(month.count ? 8 : 0, (month.count / maxMonth) * 100)}%` }} /></div>
                    <span>{month.label}</span>
                  </div>
                ))}
              </div>
            </section>
            <section className="card insights-panel">
              <h2>Pipeline by stage</h2>
              <p className="hint">Current stage across all saved roles</p>
              <div className="stage-breakdown">
                {stageCounts.map(({ stage, count }) => (
                  <div className="stage-row" key={stage}>
                    <span className={`stage-mark ${STAGE_CLASS[stage]}`} />
                    <span>{stage}</span>
                    <progress max={apps.length} value={count} aria-label={`${count} applications in ${stage}`} />
                    <strong>{count}</strong>
                  </div>
                ))}
              </div>
            </section>
          </div>

          <section className="card insights-next">
            <div><h2>Next focus</h2><p className="hint">Prioritize follow-ups for roles that have been waiting on a response.</p></div>
            <Link className="btn sm" href="/followups">Review follow-ups</Link>
          </section>
          <p className="note">Reply and interview metrics are calculated from your recorded application stage history.</p>
        </>
      )}
    </section>
  );
}
