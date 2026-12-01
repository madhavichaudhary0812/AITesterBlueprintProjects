"use client";

import { useState, useSyncExternalStore } from "react";
import { db } from "@/lib/db";
import { usePrefs } from "@/lib/hooks";
import { updatePrefs } from "@/lib/prefs";
import { notificationPermission } from "@/lib/reminderHooks";
import { requestAlerts } from "./AlertsCard";
import { useToast } from "./Toast";

const subscribe = () => () => {};

/** Notification channels (PRD module 4 and 13). Email needs sign-in (milestone 4); extension pop-ups come with the extension (milestone 6). */
export function NotificationSettings() {
  const prefs = usePrefs();
  const toast = useToast();
  const [, bump] = useState(0);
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
          <p>Sign in with Google to get reminder emails</p>
        </div>
        <input type="checkbox" className="sw" checked={false} disabled aria-label="Email to Gmail" readOnly />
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
