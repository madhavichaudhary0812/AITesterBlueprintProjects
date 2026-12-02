"use client";

import Link from "next/link";
import { useAccount } from "./Account";

const sinceText = (iso: string | null) => {
  if (!iso) return "";
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  return mins < 1 ? "Synced just now" : `Synced ${mins} min ago`;
};

/** Banner under the top bar: guest prompt, or signed-in sync status (prototype gbar). */
export function AccountBanner() {
  const { account, authAvailable, signIn, sync, lastSyncAt } = useAccount();
  if (account) {
    return (
      <div className="gbar">
        <span>
          <b>{sync === "error" ? "Sync paused" : sync === "syncing" ? "Syncing…" : sinceText(lastSyncAt) || "Synced"}</b> · {account.email} · Gmail reminders {account.emailReminders && account.emailAvailable ? "on" : "off"}
        </span>
        <span className="chip gr">Cloud backup on</span>
      </div>
    );
  }
  return (
    <div className="gbar">
      <span>
        <b>Guest mode</b> · your data is only in this browser. Sign in to back it up and get Gmail reminders.
      </span>
      <button type="button" className="btn sm pri" onClick={signIn} disabled={!authAvailable} title={authAvailable ? undefined : "Email sign-in isn’t set up on this server yet"}>
        Sign in or create account
      </button>
    </div>
  );
}

export function Avatar() {
  const { account } = useAccount();
  const label = account ? (account.name ?? account.email ?? "?").trim().charAt(0).toUpperCase() : "Guest";
  return (
    <Link
      href="/profile"
      className="av"
      title={account?.email ?? "Guest"}
      aria-label={account ? "Edit profile" : "Open profile"}
      style={{ textDecoration: "none" }}
    >
      {label}
    </Link>
  );
}
