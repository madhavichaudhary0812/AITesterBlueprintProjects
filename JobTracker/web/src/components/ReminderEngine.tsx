"use client";

import { useReminderEngine } from "@/lib/reminderHooks";

/** Runs the in-browser reminder engine while the app is open. */
export function ReminderEngine() {
  useReminderEngine();
  return null;
}
