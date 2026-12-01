"use client";

import { useState, useSyncExternalStore } from "react";
import { db } from "@/lib/db";
import { usePrefs } from "@/lib/hooks";
import { updatePrefs } from "@/lib/prefs";
import { notificationPermission } from "@/lib/reminderHooks";
import { useAccount } from "./Account";
import { requestAlerts } from "./AlertsCard";
import { useToast } from "./Toast";

const subscribe = () => () => {};

/** Notification channels (PRD module 4 and 13). Email needs sign-in (milestone 4); extension pop-ups come with the extension (milestone 6). */
export function NotificationSettings() {
  const prefs = usePrefs();
  const toast = useToast();
  const [, bump] = useState(0);
  const { account, refresh } = useAccount();
  const emailOn = Boolean(account?.emailReminders && account.emailAvailable);
  const toggleEmail = async (on: boolean) => {
    const r = await fetch("/api/account", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ emailReminders: on }) });
    if (r.ok) await refresh();
    toast(r.ok ? (on ? "Reminder emails are on." : "Reminder emails are off.") : "Couldn’t change reminder emails. Try again.");
  };
  const perm = useSyncExternalStore(subscribe, notificationPermission, () => "default" as const);

  const turnOn = async () => {
    const r = await requestAlerts();
    bump((n) => n + 1);
    toast(r === "granted" ? "Alerts are on." : r === "denied" ? "Pop-ups are blocked in this browser." : "Pop-ups aren’t turned on yet.");
  };

  const popupText =
    perm === "granted"
      ? "Allowed in this browser"
      : perm === "denied"
        ? "Blocked: click the lock icon in the address bar → Notifications → Allow"
        : perm === "unsupported"
          ? "This browser can’t show pop-ups. On iPhone, add the app to your Home Screen first."
          : "Not turned on yet";

  return (
    <div data-testid="notification-settings">
      <div className="rowx">
        <div>
          <b>Email to Gmail</b>
          <p>{!account ? "Sign in with Google to get reminder emails" : account.emailAvailable ? `${account.email} · daily summary at ${prefs.digestTime}` : "Email sending isn’t set up on this server yet"}</p>
        </div>
        <input type="checkbox" className="sw" checked={emailOn} disabled={!account?.emailAvailable} aria-label="Email to Gmail" onChange={(e) => toggleEmail(e.target.checked)} />
      </div>
      <div className="rowx">
        <div>
          <b>Browser pop-ups</b>
          <p data-testid="popup-status">{popupText}</p>
        </div>
        {perm === "granted" ? (
          <input type="checkbox" className="sw" aria-label="Browser pop-ups" checked={prefs.popups} onChange={(e) => updatePrefs(db, { popups: e.target.checked })} />
        ) : perm === "default" ? (
          <button type="button" className="btn sm" onClick={turnOn}>
            Turn on
          </button>
        ) : (
          <span className={`chip ${perm === "denied" ? "rd" : "gy"}`}>{perm === "denied" ? "Blocked" : "Unavailable"}</span>
        )}
      </div>
      <div className="rowx">
        <div>
          <b>Extension pop-ups</b>
          <p>Install the Chrome extension to get pop-ups from it</p>
        </div>
        <input type="checkbox" className="sw" checked={false} disabled aria-label="Extension pop-ups" readOnly />
      </div>
      <div className="rowx">
        <div>
          <b>In-app bell</b>
          <p>Always on</p>
        </div>
        <input type="checkbox" className="sw" checked disabled aria-label="In-app bell" readOnly />
      </div>
    </div>
  );
}
