"use client";

import { SerwistProvider } from "@serwist/turbopack/react";
import type { ReactNode } from "react";
import { AccountProvider } from "./Account";
import { AppUIProvider } from "./AppUI";
import { ReminderEngine } from "./ReminderEngine";
import { Sidebar } from "./Sidebar";
import { ToastProvider } from "./Toast";
import { TopBar } from "./TopBar";
import { UpdatePrompt } from "./UpdatePrompt";

/** Sidebar + main layout from the prototype; under 760 px the sidebar becomes a scrolling tab row. */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <SerwistProvider swUrl="/serwist/sw.js" disable={process.env.NODE_ENV === "development"} reloadOnOnline={false}>
      <ToastProvider>
        <AccountProvider>
        <AppUIProvider>
          <div className="app">
            <Sidebar />
            <main>
              <TopBar />
              {children}
            </main>
          </div>
          <UpdatePrompt />
          <ReminderEngine />
        </AppUIProvider>
        </AccountProvider>
      </ToastProvider>
    </SerwistProvider>
  );
}
