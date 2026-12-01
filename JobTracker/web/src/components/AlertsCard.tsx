"use client";

import { useSyncExternalStore } from "react";
import { db } from "@/lib/db";
import { usePrefs } from "@/lib/hooks";
import { updatePrefs } from "@/lib/prefs";
import { notificationPermission } from "@/lib/reminderHooks";
import { claimPopups } from "@/lib/reminders";
import { useToast } from "./Toast";

const subscribe = () => () => {};
const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent);
const standalone = () => window.matchMedia("(display-mode: standalone)").matches;

/** Asks the browser for notification permission, after the user chose to. Already-due reminders are not popped up all at once. */
export async function requestAlerts(): Promise<NotificationPermission | "unsupported"> {
  if (notificationPermission() === "unsupported") return "unsupported";
  const result = await Notification.requestPermission();
  if (result === "granted") await claimPopups(db, new Date());
  return result;
}

/**
 * The app's own explanation before the browser's permission prompt (PRD module 13).
 * "Not now" hides it for 7 days (P2). On iPhone, the "Add to Home Screen" guide comes first.
 */
export function AlertsCard() {
  const prefs = usePrefs();
  const toast = useToast();
  const perm = useSyncExternalStore(subscribe, notificationPermission, () => "default" as const);
  const ios = useSyncExternalStore(subscribe, () => isIos() && !standalone(), () => false);

  const hidden = prefs.alertsSnoozedUntil && new Date(prefs.alertsSnoozedUntil) > new Date();
  if (hidden || perm === "granted" || perm === "denied") return null;
  if (perm === "unsupported" && !ios) return null;

  const notNow = async () => {
    const until = new Date(Date.now() + 7 * 864e5);
    await updatePrefs(db, { alertsSnoozedUntil: until.toISOString() });
    toast(`Okay. We’ll ask again on ${until.getDate()} ${until.toLocaleString("en-GB", { month: "short" })}.`, () => updatePrefs(db, { alertsSnoozedUntil: undefined }));
  };

  const turnOn = async () => {
    const r = await requestAlerts();
    toast(r === "granted" ? "Alerts are on." : r === "denied" ? "Pop-ups are blocked. Settings shows how to unblock them." : "Pop-ups aren’t turned on yet.");
  };

  return (
    <div className="alert" data-testid="alerts-card">
      <div>
        <b>{ios ? "Add Job Tracker to your Home Screen to get pop-ups" : "Get a pop-up when a follow-up or interview is due"}</b>
        <p>{ios ? "On iPhone, tap Share, then Add to Home Screen, and open the app from there." : "Your browser will ask for permission next. You can turn it off any time in Settings."}</p>
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        {!ios && (
          <button type="button" className="btn pri" onClick={turnOn}>
            Turn on alerts
          </button>
        )}
        <button type="button" className="btn ghost" onClick={notNow}>
          Not now
        </button>
      </div>
    </div>
  );
}
