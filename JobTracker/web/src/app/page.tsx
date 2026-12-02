"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useRouter } from "next/navigation";
import { useMemo } from "react";
import { useAccount } from "@/components/Account";
import { AlertsCard } from "@/components/AlertsCard";
import { useAppUI } from "@/components/AppUI";
import { DueCard } from "@/components/DueCard";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { db } from "@/lib/db";
import { formatDay, formatShort, startOfWeek } from "@/lib/dates";
import { dateFromKey, daysBetween, nextFollowUp, pct, reached } from "@/lib/derived";
import { useApplications, useInterviews, usePrefs, useStageEvents } from "@/lib/hooks";
import { CLOSED_STAGES, STAGE_CLASS, todayTileStages } from "@/lib/stages";

const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

/** Today (home): stage tiles, stats, priority applications, upcoming interviews, next 7 days, recent activity. */
export default function TodayPage() {
  const apps = useApplications();
  const events = useStageEvents();
  const interviews = useInterviews();
  const { followUpStage, weeklyGoal } = usePrefs();
  const { account, loading: accountLoading } = useAccount();
  const { openJob, setStageFilter } = useAppUI();
  const router = useRouter();
  const today = useMemo(() => new Date(), []);
  const activity = useLiveQuery(() => db.activityEvents.orderBy("at").reverse().limit(5).toArray(), []) ?? [];

  if (apps === undefined) return <section className="view" />;

  const byId = new Map(apps.map((a) => [a.id, a]));
  const weekStart = startOfWeek(today).getTime();
  const thisWeek = apps.filter((a) => a.appliedAt && new Date(a.appliedAt).getTime() >= weekStart).length;
  const applied = apps.filter((a) => a.appliedAt);
  const replied = applied.filter((a) => reached(a, events) >= 2);
  const active = apps.filter((a) => !CLOSED_STAGES.includes(a.stage) && a.stage !== "Wishlist").length;
  const upcoming = interviews
    .filter((v) => byId.has(v.applicationId) && new Date(v.startsAt) >= today)
    .sort((x, y) => x.startsAt.localeCompare(y.startsAt));
  const priority = apps.filter((a) => a.priority === 3 && !CLOSED_STAGES.includes(a.stage));

  const next7: { at: Date; cls: string; text: string; id: string }[] = [];
  for (const a of apps) {
    if (a.stage === "Wishlist" && a.deadline) next7.push({ at: dateFromKey(a.deadline), cls: "rd", text: `Apply by · ${a.company}`, id: a.id });
    if (a.stage === "Offer" && a.offerReplyBy) next7.push({ at: dateFromKey(a.offerReplyBy), cls: "gr", text: `Offer reply · ${a.company}`, id: a.id });
    const f = nextFollowUp(a, today);
    if (f) next7.push({ at: f, cls: "am", text: `Follow up · ${a.company}`, id: a.id });
  }
  for (const v of upcoming) next7.push({ at: new Date(v.startsAt), cls: "bl", text: `${v.round} · ${byId.get(v.applicationId)?.company}`, id: v.applicationId });
  const soon = next7.filter((e) => {
    const n = daysBetween(today, e.at);
    return n >= 0 && n <= 7;
  }).sort((x, y) => x.at.getTime() - y.at.getTime());

  const recent = [
    ...events.map((e) => ({ at: e.changedAt, text: `${byId.get(e.applicationId)?.company ?? ""} → ${e.toStage}` })),
    ...activity.filter((a) => a.kind !== "created").map((a) => ({ at: a.at, text: `${byId.get(a.applicationId)?.company ?? ""}: ${a.detail}` })),
  ]
    .filter((r) => !r.text.startsWith(" "))
    .sort((x, y) => y.at.localeCompare(x.at))
    .slice(0, 5);
  const greetingName = accountLoading ? "" : account?.firstName?.trim() ?? "";
  const greeting = greetingName ? `Good morning, ${greetingName}` : "Hello Guest";

  return (
    <section className="view">
      <PageHeader title={greeting} sub={formatDay(today)} />
      {apps.length > 0 && <AlertsCard />}
      {apps.length === 0 ? (
        <EmptyState title="Start your job search here" text="Add a job, install the extension, or load sample data to look around. Everything stays in this browser until you sign in." />
      ) : (
        <>
          <div className="stiles" aria-label="Applications by stage">
            {todayTileStages(followUpStage).map((s) => (
              <button
                key={s}
                type="button"
                className={`stile ${STAGE_CLASS[s]}`}
                data-testid={`tile-${s}`}
                onClick={() => {
                  setStageFilter(s);
                  router.push("/table");
                }}
              >
                <i aria-hidden="true" />
                <b>{apps.filter((a) => a.stage === s).length}</b>
                <span>{s}</span>
              </button>
            ))}
          </div>
          <div className="tiles">
            {(
              [
                ["Applied this week", `${thisWeek} / ${weeklyGoal}`],
                ["Reply rate", `${pct(replied.length, applied.length)}%`],
                ["Interviews ahead", upcoming.length],
                ["Active applications", active],
              ] as const
            ).map(([label, v]) => (
              <div key={label} className="card tile">
                <span>{label}</span>
                <div className="n">{v}</div>
              </div>
            ))}
          </div>
          <div className="grid2">
            <div className="stackc">
              <DueCard />
              <div className="card">
                <h2>Next 7 days</h2>
                {soon.length ? (
                  <ul className="due">
                    {soon.map((e, i) => (
                      <li key={i}>
                        <span className={`dot ${e.cls}`} />
                        <div>
                          <button type="button" className="link" onClick={() => openJob(e.id)}>
                            {e.text}
                          </button>
                          <div className="s">{daysBetween(today, e.at) === 0 ? "Today" : formatDay(e.at)}</div>
                        </div>
                        <span />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="empty">Nothing in the next 7 days.</p>
                )}
              </div>
              <div className="card">
                <h2>Priority applications</h2>
                {priority.length ? (
                  <ul className="due">
                    {priority.map((a) => (
                      <li key={a.id}>
                        <span className="dot mg" />
                        <div>
                          <button type="button" className="link" onClick={() => openJob(a.id)}>
                            {a.company}
                          </button>{" "}
                          · {a.role}
                          <div className="s">{a.nextAction ?? ""}</div>
                        </div>
                        <span className={`chip ${STAGE_CLASS[a.stage]}`}>{a.stage}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="empty">Star a job as high priority to pin it here.</p>
                )}
              </div>
            </div>
            <div className="stackc">
              <div className="card">
                <h2>Upcoming interviews</h2>
                {upcoming.length ? (
                  upcoming.map((v) => {
                    const d = new Date(v.startsAt);
                    return (
                      <div key={v.id} className="iv">
                        <div className="when">
                          {hhmm(d)}
                          <small>{formatDay(d)}</small>
                        </div>
                        <div>
                          <b>{byId.get(v.applicationId)?.company}</b> · {v.round}
                          <div className="sub" style={{ margin: 0, fontSize: 13.5 }}>
                            {v.mode}
                            {v.interviewer ? ` with ${v.interviewer}` : ""}
                          </div>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <p className="empty">No interviews booked.</p>
                )}
              </div>
              <div className="card">
                <h2>Recent activity</h2>
                <ul className="due">
                  {recent.map((r, i) => (
                    <li key={i}>
                      <span className="dot gy" />
                      <div>
                        {r.text}
                        <div className="s">{daysBetween(new Date(r.at), today) === 0 ? "Today" : formatShort(new Date(r.at))}</div>
                      </div>
                      <span />
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
