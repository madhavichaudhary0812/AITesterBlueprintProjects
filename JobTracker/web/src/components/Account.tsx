"use client";

import { signIn as authSignIn, signOut as authSignOut } from "next-auth/react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { db } from "@/lib/db";
import { getMeta, installSyncHooks, setMeta, syncOnce } from "@/lib/sync";
import { Modal } from "./Modal";
import { useToast } from "./Toast";

export interface AccountInfo {
  id: string;
  email: string | null;
  name: string | null;
  image: string | null;
  emailReminders: boolean;
  emailAvailable: boolean;
  googleSince: string;
}

type SyncState = "idle" | "syncing" | "synced" | "error";

interface AccountCtx {
  /** Sign-in is configured on this server (Google client, database, secret). */
  authAvailable: boolean;
  account: AccountInfo | null;
  loading: boolean;
  sync: SyncState;
  lastSyncAt: string | null;
  signIn: () => void;
  signOut: () => Promise<void>;
  refresh: () => Promise<void>;
  syncNow: () => Promise<void>;
}

const Ctx = createContext<AccountCtx | null>(null);
export function useAccount(): AccountCtx {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAccount must be used inside AccountProvider");
  return c;
}

let hooksInstalled = false;

/** Optional Google sign-in and cloud sync. Guests never call the server. */
export function AccountProvider({ children }: { children: ReactNode }) {
  const toast = useToast();
  const [authAvailable, setAuthAvailable] = useState(false);
  const [account, setAccount] = useState<AccountInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [sync, setSync] = useState<SyncState>("idle");
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const [merge, setMerge] = useState<{ count: number } | null>(null);
  const busy = useRef(false);

  const refresh = useCallback(async () => {
    try {
      const cfg = (await (await fetch("/api/config")).json()) as { auth: boolean };
      setAuthAvailable(cfg.auth);
      if (!cfg.auth) {
        setAccount(null);
        return;
      }
      const r = await fetch("/api/account", { cache: "no-store" });
      setAccount(r.ok ? ((await r.json()) as AccountInfo) : null);
    } catch {
      /* offline: keep the last known state */
    } finally {
      setLoading(false);
    }
  }, []);

  const syncNow = useCallback(async () => {
    if (!account || busy.current || !navigator.onLine) return;
    if ((await getMeta(db, "syncedUserId")) !== account.id) return;
    busy.current = true;
    setSync("syncing");
    try {
      await syncOnce(db);
      setSync("synced");
      setLastSyncAt(new Date().toISOString());
    } catch {
      setSync("error");
    } finally {
      busy.current = false;
    }
  }, [account]);

  /** First sync for this account in this browser: push everything, pull everything. */
  const firstSync = useCallback(async () => {
    if (!account) return;
    setSync("syncing");
    try {
      await syncOnce(db, undefined, true);
      await setMeta(db, "syncedUserId", account.id);
      setSync("synced");
      setLastSyncAt(new Date().toISOString());
    } catch {
      setSync("error");
    }
  }, [account]);

  useEffect(() => {
    void Promise.resolve().then(refresh);
  }, [refresh]);

  useEffect(() => {
    if (hooksInstalled) return;
    installSyncHooks(db);
    hooksInstalled = true;
  }, []);

  // First sign-in in this browser: preview the guest data before merging it (G1).
  useEffect(() => {
    if (!account) return;
    void (async () => {
      const synced = await getMeta(db, "syncedUserId");
      if (synced === account.id) {
        void syncNow();
        return;
      }
      const count = await db.applications.count();
      if (count > 0) setMerge({ count });
      else await firstSync();
    })();
  }, [account, firstSync, syncNow]);

  useEffect(() => {
    if (!account) return;
    const t = setInterval(() => void syncNow(), 60_000);
    const onOnline = () => void syncNow();
    const onVisible = () => document.visibilityState === "visible" && void syncNow();
    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(t);
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [account, syncNow]);

  const signOut = useCallback(async () => {
    await authSignOut({ redirect: false });
    setAccount(null);
    setSync("idle");
    toast("Signed out. Your data stays in this browser.");
  }, [toast]);

  const value = useMemo<AccountCtx>(
    () => ({ authAvailable, account, loading, sync, lastSyncAt, signIn: () => void authSignIn("google"), signOut, refresh, syncNow }),
    [authAvailable, account, loading, sync, lastSyncAt, signOut, refresh, syncNow],
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      <Modal open={merge !== null} onClose={() => setMerge(null)} label="Add your data to your account">
        <h2>Sign in with Google</h2>
        <p>Found {merge?.count} applications in this browser. Add them to your account? Records already in your account are matched, so nothing is duplicated.</p>
        <div style={{ display: "flex", gap: 8, justifyContent: "end", flexWrap: "wrap", marginTop: 12 }}>
          <button
            type="button"
            className="btn"
            onClick={async () => {
              setMerge(null);
              await signOut();
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn pri"
            onClick={async () => {
              const n = merge?.count ?? 0;
              setMerge(null);
              await firstSync();
              toast(`Signed in. ${n} applications synced. Gmail reminders are on.`);
            }}
          >
            Add {merge?.count} to my account
          </button>
        </div>
      </Modal>
    </Ctx.Provider>
  );
}
