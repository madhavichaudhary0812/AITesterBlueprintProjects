"use client";

import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  rectIntersection,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type KeyboardCoordinateGetter,
} from "@dnd-kit/core";
import { useMemo, useState } from "react";
import { useAppUI } from "@/components/AppUI";
import { EmptyState } from "@/components/EmptyState";
import { JobCard } from "@/components/JobCard";
import { PageHeader } from "@/components/PageHeader";
import { useToast } from "@/components/Toast";
import { moveApplication, reorderBefore, undoMove } from "@/lib/applications";
import { db } from "@/lib/db";
import { kpis } from "@/lib/derived";
import { useApplications, useInterviews, usePrefs, useStageEvents } from "@/lib/hooks";
import { CLOSED_STAGES, STAGE_CLASS } from "@/lib/stages";
import type { Application, Interview, StageName } from "@/lib/types";

type Column = StageName | "Closed";

/** One-line description under each stage, from the prototype. */
const DESC: Record<Column, string> = {
  Wishlist: "Saved, not applied yet",
  Applied: "Application sent",
  "Follow-up": "Pinged recruiter or referral",
  Screening: "Recruiter or test round",
  Interviewing: "In interview rounds",
  Offer: "Offer received",
  Closed: "Accepted, rejected, withdrawn or ghosted",
  Accepted: "",
  Rejected: "",
  Withdrawn: "",
  Ghosted: "",
};

const colOf = (a: Application): Column => (CLOSED_STAGES.includes(a.stage) ? "Closed" : a.stage);
/** Dropping on Closed marks the job Rejected, as in the prototype. */
const stageFor = (c: Column): StageName => (c === "Closed" ? "Rejected" : c);

/** Arrow keys jump the held card to the previous or next column (K1). */
const columnJump: KeyboardCoordinateGetter = (event, { currentCoordinates }) => {
  if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return undefined;
  event.preventDefault();
  const cols = [...document.querySelectorAll<HTMLElement>("[data-col]")];
  const rects = cols.map((c) => c.getBoundingClientRect());
  const i = rects.findIndex((r) => currentCoordinates.x >= r.left && currentCoordinates.x < r.right);
  const j = i + (event.key === "ArrowRight" ? 1 : -1);
  if (i < 0 || j < 0 || j >= cols.length) return currentCoordinates;
  cols[j].scrollIntoView({ block: "nearest", inline: "nearest" });
  const r = cols[j].getBoundingClientRect();
  return { x: r.left + 12, y: currentCoordinates.y };
};

function DraggableCard({ app, interviews, today }: { app: Application; interviews: Interview[]; today: Date }) {
  const { openJob } = useAppUI();
  const drag = useDraggable({ id: app.id, data: { app } });
  const drop = useDroppable({ id: `card:${app.id}`, data: { app } });
  return (
    <div
      ref={(el) => {
        drag.setNodeRef(el);
        drop.setNodeRef(el);
      }}
      {...drag.attributes}
      {...drag.listeners}
      aria-roledescription="job card"
      aria-label={`${app.company}, ${app.role}, ${app.stage}`}
      className={drag.isDragging ? "dragging" : undefined}
      onClick={() => openJob(app.id)}
      onKeyDown={(e) => {
        if (e.key === "Enter" && e.target === e.currentTarget) {
          e.preventDefault();
          openJob(app.id);
          return;
        }
        drag.listeners?.onKeyDown?.(e);
      }}
    >
      <JobCard app={app} interviews={interviews} today={today} />
    </div>
  );
}

function BoardColumn({ col, apps, interviews, today, empty }: { col: Column; apps: Application[]; interviews: Interview[]; today: Date; empty: boolean }) {
  const { setNodeRef, isOver } = useDroppable({ id: `col:${col}` });
  return (
    <div ref={setNodeRef} className={`col ${col === "Closed" ? "rd" : STAGE_CLASS[col]}${isOver ? " over" : ""}`} data-col={col} aria-label={`${col}, ${apps.length} jobs`} role="region">
      <h3>
        <span>{col}</span>
        <span>{apps.length}</span>
      </h3>
      <div className="desc">{DESC[col]}</div>
      {apps.map((a) => (
        <DraggableCard key={a.id} app={a} interviews={interviews} today={today} />
      ))}
      {!apps.length && <p className="empty" style={{ padding: "10px 4px" }}>{empty ? "" : "Drop a card here"}</p>}
    </div>
  );
}

export default function BoardPage() {
  const apps = useApplications();
  const events = useStageEvents();
  const interviews = useInterviews();
  const { followUpStage } = usePrefs();
  const toast = useToast();
  const [sort, setSort] = useState<"manual" | "new" | "old">("manual");
  const [active, setActive] = useState<Application | null>(null);
  const today = useMemo(() => new Date(), []);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: columnJump, keyboardCodes: { start: ["Space"], cancel: ["Escape"], end: ["Space"] } }),
  );

  const columns: Column[] = ["Wishlist", "Applied", ...(followUpStage ? (["Follow-up"] as Column[]) : []), "Screening", "Interviewing", "Offer", "Closed"];
  const byName = (id: string) => apps?.find((a) => a.id === id);
  const columnOfOver = (overId: string): Column | null => {
    if (overId.startsWith("col:")) return overId.slice(4) as Column;
    const a = byName(overId.slice(5));
    return a ? colOf(a) : null;
  };

  const announcements: Announcements = {
    onDragStart: ({ active: a }) => `Picked up ${byName(String(a.id))?.company ?? "card"}. Use the left and right arrow keys to choose a stage, then press Space to drop it.`,
    onDragOver: ({ active: a, over }) => (over ? `${byName(String(a.id))?.company ?? "Card"} is over ${columnOfOver(String(over.id))}.` : undefined),
    onDragEnd: ({ active: a, over }) => {
      const app = byName(String(a.id));
      const c = over ? columnOfOver(String(over.id)) : null;
      if (!app || !c) return `${app?.company ?? "Card"} was dropped and not moved.`;
      return c === colOf(app) ? `${app.company} stays in ${app.stage}.` : `${app.company} moved to ${stageFor(c)}.`;
    },
    onDragCancel: ({ active: a }) => `Moving ${byName(String(a.id))?.company ?? "card"} was cancelled.`,
  };

  const onDragEnd = async ({ active: a, over }: DragEndEvent) => {
    setActive(null);
    if (!over || !apps) return;
    const app = byName(String(a.id));
    const target = columnOfOver(String(over.id));
    if (!app || !target) return;
    if (target === colOf(app)) {
      const overId = String(over.id);
      if (overId.startsWith("card:") && overId.slice(5) !== app.id) {
        await reorderBefore(db, app.id, overId.slice(5));
        setSort("manual");
        toast("Card reordered.");
      }
      return;
    }
    const to = stageFor(target);
    const prev = await moveApplication(db, app.id, to);
    if (prev) toast(`${app.company} moved to ${to}. Reminders updated.`, () => undoMove(db, prev));
  };

  if (apps === undefined) return <section className="view" />;
  const k = kpis(apps, events);
  const order = (list: Application[]) =>
    sort === "manual" ? [...list].sort((x, y) => x.sortOrder - y.sortOrder) : [...list].sort((x, y) => x.lastActivityAt.localeCompare(y.lastActivityAt) * (sort === "new" ? -1 : 1));

  return (
    <section className="view">
      <PageHeader title="Board" sub="Drag a card to another stage, or focus a card, press Space, use ← → and press Space again.">
        <label style={{ minWidth: 170 }}>
          Sort
          <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
            <option value="manual">Manual</option>
            <option value="new">Newest first</option>
            <option value="old">Oldest first</option>
          </select>
        </label>
      </PageHeader>
      {apps.length === 0 ? (
        <EmptyState title="Start your job search here" text="Add a job, install the extension, or load sample data to look around. Everything stays in this browser until you sign in." />
      ) : (
        <>
          <div className="kpis" aria-label="Totals">
            {(
              [
                ["Total", k.total],
                ["Applied", k.applied],
                ["Interviews", k.interviews],
                ["Offers", k.offers],
                ["Rejected", k.rejected],
                ["Interview rate", `${k.interviewRate}%`],
              ] as const
            ).map(([label, v]) => (
              <span key={label}>
                <b>{v}</b>
                {label}
              </span>
            ))}
          </div>
          <DndContext
            sensors={sensors}
            collisionDetection={rectIntersection}
            accessibility={{
              announcements,
              screenReaderInstructions: { draggable: "To move a job, press Space. Use the left and right arrow keys to choose a stage, then press Space to drop it, or Escape to cancel. Press Enter to open the job." },
            }}
            onDragStart={({ active: a }) => setActive(byName(String(a.id)) ?? null)}
            onDragCancel={() => setActive(null)}
            onDragEnd={onDragEnd}
          >
            <div className="cols">
              {columns.map((c) => (
                <BoardColumn key={c} col={c} apps={order(apps.filter((a) => colOf(a) === c))} interviews={interviews} today={today} empty={false} />
              ))}
            </div>
            <DragOverlay>{active ? <JobCard app={active} interviews={interviews} today={today} /> : null}</DragOverlay>
          </DndContext>
        </>
      )}
    </section>
  );
}
