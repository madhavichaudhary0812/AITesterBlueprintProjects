"use client";

import { useMemo, useState } from "react";
import { useAppUI } from "@/components/AppUI";
import { PageHeader } from "@/components/PageHeader";
import { toDateKey } from "@/lib/dates";
import { daysBetween, nextFollowUp } from "@/lib/derived";
import { useApplications, useInterviews } from "@/lib/hooks";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

interface CalEvent {
  day: string;
  cls: string;
  text: string;
  appId: string;
}

/** Month calendar: deadlines, follow-ups, interviews and offer decisions (prototype). */
export default function CalendarPage() {
  const apps = useApplications() ?? [];
  const interviews = useInterviews();
  const { openJob } = useAppUI();
  const today = useMemo(() => new Date(), []);
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));

  const events: CalEvent[] = [];
  for (const a of apps) {
    if (a.stage === "Wishlist" && a.deadline) events.push({ day: a.deadline, cls: "rd", text: `Deadline · ${a.company}`, appId: a.id });
    if (a.stage === "Offer" && a.offerReplyBy) events.push({ day: a.offerReplyBy, cls: "gr", text: `Offer reply · ${a.company}`, appId: a.id });
    const f = nextFollowUp(a, today);
    if (f && daysBetween(today, f) >= 0) events.push({ day: toDateKey(f), cls: "am", text: `Follow up · ${a.company}`, appId: a.id });
  }
  for (const v of interviews) {
    const app = apps.find((a) => a.id === v.applicationId);
    if (!app) continue;
    const d = new Date(v.startsAt);
    events.push({ day: toDateKey(d), cls: "bl", text: `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")} ${app.company}`, appId: app.id });
  }
  events.sort((x, y) => x.day.localeCompare(y.day));

  const first = month;
  const offset = (first.getDay() + 6) % 7;
  const days = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  const todayKey = toDateKey(today);
  const shift = (n: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + n, 1));

  return (
    <section className="view">
      <PageHeader title={`${MONTHS[month.getMonth()]} ${month.getFullYear()}`} sub="Deadlines, follow-ups, interviews and offer decisions.">
        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" className="btn" onClick={() => shift(-1)} aria-label="Previous month">
            ←
          </button>
          <button type="button" className="btn" onClick={() => setMonth(new Date(today.getFullYear(), today.getMonth(), 1))}>
            Today
          </button>
          <button type="button" className="btn" onClick={() => shift(1)} aria-label="Next month">
            →
          </button>
        </div>
      </PageHeader>
      <div className="cal">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
          <div key={d} className="h">
            {d}
          </div>
        ))}
        {Array.from({ length: offset }, (_, i) => (
          <div key={`x${i}`} className="d x" />
        ))}
        {Array.from({ length: days }, (_, i) => {
          const key = toDateKey(new Date(first.getFullYear(), first.getMonth(), i + 1));
          const list = events.filter((e) => e.day === key);
          return (
            <div key={key} className={`d${key === todayKey ? " t" : ""}`} data-day={key}>
              <b>{i + 1}</b>
              {list.slice(0, 3).map((e, j) => (
                <button key={j} type="button" className={`e ${e.cls}`} title={e.text} onClick={() => openJob(e.appId)}>
                  {e.text}
                </button>
              ))}
              {list.length > 3 && (
                <span className="sub" style={{ fontSize: 12, margin: 0 }}>
                  +{list.length - 3} more
                </span>
              )}
            </div>
          );
        })}
      </div>
      <div className="legend">
        <span className="rd">● Deadline</span>
        <span className="am">● Follow-up</span>
        <span className="bl">● Interview</span>
        <span className="gr">● Offer decision</span>
      </div>
    </section>
  );
}
