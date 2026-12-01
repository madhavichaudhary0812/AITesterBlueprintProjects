"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { db } from "@/lib/db";
import { nowIso } from "@/lib/dates";
import { useDue } from "@/lib/reminderHooks";
import { describe } from "@/lib/reminderText";

/** In-app bell: unread count, the latest due reminders, read and dismissed states (PRD module 4). */
export function Bell() {
  const { due, ctx, now } = useDue();
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const visible = due.filter((r) => !r.dismissedAt);
  const unread = visible.filter((r) => !r.readAt).length;

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [open]);

  const toggle = async () => {
    const next = !open;
    setOpen(next);
    if (next) {
      const unreadOnes = visible.filter((r) => !r.readAt);
      if (unreadOnes.length) await db.reminders.bulkPut(unreadOnes.map((r) => ({ ...r, readAt: nowIso() })));
    }
  };

  return (
    <div className="bellw" ref={wrap}>
      <button type="button" className="btn bell" aria-label={`Notifications, ${unread} unread`} aria-expanded={open} onClick={toggle}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M6 16h12l-1.5-2V10a4.5 4.5 0 0 0-9 0v4z" />
          <path d="M10 19a2 2 0 0 0 4 0" />
        </svg>
        {unread > 0 && (
          <span className="cnt" data-testid="bell-count">
            {unread}
          </span>
        )}
      </button>
      {open && (
        <div className="card bellp" role="region" aria-label="Notifications">
          <h3 style={{ marginBottom: 6 }}>Notifications</h3>
          {visible.length ? (
            visible.slice(0, 5).map((r) => {
              const v = describe(r, ctx, now);
              return (
                <div key={r.id} className="rowx" style={{ padding: "8px 0" }}>
                  <div>
                    <b>{v.title}</b>
                    <p>{v.company ?? v.sub}</p>
                  </div>
                  <button type="button" className="btn sm ghost" onClick={() => db.reminders.update(r.id, { dismissedAt: nowIso() })}>
                    Dismiss
                  </button>
                </div>
              );
            })
          ) : (
            <p className="empty">Nothing new.</p>
          )}
          <p className="note">
            <Link href="/" className="link" onClick={() => setOpen(false)}>
              See all on Today
            </Link>
          </p>
        </div>
      )}
    </div>
  );
}
