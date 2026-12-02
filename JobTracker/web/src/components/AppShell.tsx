"use client";

import { SerwistProvider } from "@serwist/turbopack/react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { db } from "@/lib/db";
import { refreshLegacySampleApplications } from "@/lib/sample";
import { AccountProvider, useAccount } from "./Account";
import { AppUIProvider } from "./AppUI";
import { ReminderEngine } from "./ReminderEngine";
import { Sidebar } from "./Sidebar";
import { ToastProvider, useToast } from "./Toast";
import { TopBar } from "./TopBar";
import { UpdatePrompt } from "./UpdatePrompt";

const AUTH_PATHS = new Set(["/login", "/signup", "/forgot-password", "/reset-password", "/verify-email"]);

function ShellContent({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { account, accountDataReady, loading, syncNow } = useAccount();
  const toast = useToast();
  const isAuthPage = AUTH_PATHS.has(pathname);
  const profileIncomplete = Boolean(account && (!account.firstName?.trim() || !account.lastName?.trim()));

  useEffect(() => {
    if (loading) return;
    if (account && (pathname === "/login" || pathname === "/signup")) {
      router.replace("/");
    } else if (profileIncomplete && pathname !== "/profile") {
      router.replace("/profile");
    } else if (!account && !isAuthPage) {
      router.replace("/login");
    }
  }, [account, isAuthPage, loading, pathname, profileIncomplete, router]);

  useEffect(() => {
    if (!account || isAuthPage || pathname === "/profile") return;
    window.sessionStorage.setItem("job-tracker:last-portal-path", pathname);
  }, [account, isAuthPage, pathname]);

  useEffect(() => {
    if (!account || !accountDataReady) return;
    void refreshLegacySampleApplications(db)
      .then((updated) => {
        if (updated > 0) void syncNow();
      })
      .catch(() => toast("Could not update older QA sample roles. Reload the page to try again."));
  }, [account, accountDataReady, syncNow, toast]);

  if (isAuthPage) return <>{children}</>;
  if (loading || !account || !accountDataReady || (profileIncomplete && pathname !== "/profile")) {
    return (
      <main className="auth-page" aria-busy="true">
        <p className="auth-intro">Checking your sign-in…</p>
      </main>
    );
  }

  return (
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
  );
}

/** Auth pages are public; the portal shell is rendered only after the account is loaded. */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <SerwistProvider swUrl="/serwist/sw.js" disable={process.env.NODE_ENV === "development"} reloadOnOnline={false}>
      <ToastProvider>
        <AccountProvider>
          <ShellContent>{children}</ShellContent>
        </AccountProvider>
      </ToastProvider>
    </SerwistProvider>
  );
}
