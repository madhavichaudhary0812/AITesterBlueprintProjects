"use client";

import { useReminderEngine } from "@/lib/reminderHooks";
import { useAccount } from "./Account";

/** Runs the in-browser reminder engine while the app is open. */
export function ReminderEngine() {
  useReminderEngine(Boolean(useAccount().account));
  return null;
}
