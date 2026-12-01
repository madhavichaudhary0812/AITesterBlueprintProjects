"use client";

import { useOnline } from "@/lib/hooks";
import { useAppUI } from "./AppUI";

/** Top bar from the prototype. The bell arrives in milestone 3. */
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
        <button type="button" className="btn bell" aria-label="Notifications" disabled title="Coming in milestone 3">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M6 16h12l-1.5-2V10a4.5 4.5 0 0 0-9 0v4z" />
            <path d="M10 19a2 2 0 0 0 4 0" />
          </svg>
        </button>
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
