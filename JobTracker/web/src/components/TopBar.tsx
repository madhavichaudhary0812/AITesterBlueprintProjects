"use client";

import { useOnline } from "@/lib/hooks";
import { useAppUI } from "./AppUI";
import { Bell } from "./Bell";

/** Top bar from the prototype: search, Offline badge, Add job, bell, account. */
export function TopBar() {
  const online = useOnline();
  const { openAdd, query, setQuery } = useAppUI();
  return (
    <>
      <div className="top">
        <input className="search" type="search" placeholder="Search company or role  ( / )" aria-label="Search applications" value={query} onChange={(e) => setQuery(e.target.value)} />
        <span className="sp" />
        <span className="chip rd" hidden={online}>
          Offline
        </span>
        <button type="button" className="btn pri" id="addBtn" onClick={openAdd}>
          + Add job
        </button>
        <Bell />
        <div className="av" title="Guest">
          Guest
        </div>
      </div>
      <div className="gbar">
        <span>
          <b>Guest mode</b> · your data is only in this browser. Sign in to back it up and get Gmail reminders.
        </span>
        <button type="button" className="btn sm pri" disabled title="Coming in milestone 4">
          Sign in with Google
        </button>
      </div>
    </>
  );
}
