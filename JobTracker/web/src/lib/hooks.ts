"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useSyncExternalStore } from "react";
import { db } from "./db";
import { DEFAULT_PREFS, getPrefs } from "./prefs";
import type { Application, Contact, Goal, Offer, Prefs } from "./types";

/** All applications in this browser; `undefined` while IndexedDB is loading. */
export function useApplications(): Application[] | undefined {
  return useLiveQuery(() => db.applications.filter((a) => !a.deleted).toArray(), []);
}

export function usePrefs(): Prefs {
  return useLiveQuery(() => getPrefs(db), []) ?? DEFAULT_PREFS;
}

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

export function useOnline(): boolean {
  return useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
}

export function useStageEvents() {
  return useLiveQuery(() => db.stageEvents.toArray(), []) ?? [];
}

export function useInterviews() {
  return useLiveQuery(() => db.interviews.toArray(), []) ?? [];
}

export function useResumeLabels(): string[] {
  return useLiveQuery(async () => (await db.resumes.toArray()).map((r) => r.label), []) ?? [];
}

export function useContacts(): Contact[] | undefined {
  return useLiveQuery(() => db.contacts.filter((contact) => !contact.deleted).toArray(), []);
}

export function useOffers(): Offer[] | undefined {
  return useLiveQuery(() => db.offers.filter((offer) => !offer.deleted).toArray(), []);
}

export function useGoals(): Goal[] | undefined {
  return useLiveQuery(() => db.goals.filter((goal) => !goal.deleted).toArray(), []);
}
