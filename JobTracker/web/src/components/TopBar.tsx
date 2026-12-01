"use client";

import { useOnline } from "@/lib/hooks";
import { useAppUI } from "./AppUI";
import { AccountBanner, Avatar } from "./AccountBits";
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
        <Avatar />
      </div>
      <AccountBanner />
    </>
  );
}
