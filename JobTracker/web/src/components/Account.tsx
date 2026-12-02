"use client";

import { signIn as authSignIn, signOut as authSignOut } from "next-auth/react";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { db, recordTables } from "@/lib/db";
import { getMeta, installSyncHooks, setMeta, syncOnce } from "@/lib/sync";
import { Modal } from "./Modal";
import { ProfileEditor } from "./ProfileEditor";
import { useToast } from "./Toast";

export interface AccountInfo {
  id: string;
  email: string | null;
  name: string | null;
  firstName: string | null;
  lastName: string | null;
  currentCompany: string | null;
  pendingEmail: string | null;
  image: string | null;
  emailReminders: boolean;
  emailAvailable: boolean;
  memberSince: string;
}

type SyncState = "idle" | "syncing" | "synced" | "error";

interface AccountCtx {
  /** Database, password, and email authentication are configured on this server. */
  authAvailable: boolean;
  account: AccountInfo | null;
  accountDataReady: boolean;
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

/** Optional passwordless email sign-in and cloud sync. Guests never call the server. */
export function AccountProvider({ children }: { children: ReactNode }) {
  const toast = useToast();
  const pathname = usePathname();
  const router = useRouter();
  const [authAvailable, setAuthAvailable] = useState(false);
  const [account, setAccount] = useState<AccountInfo | null>(null);
  const [dataReadyUserId, setDataReadyUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [sync, setSync] = useState<SyncState>("idle");
  const [lastSyncAt, setLastSyncAt] = useState<string | null>(null);
  const [merge, setMerge] = useState<{ count: number } | null>(null);
  const [signInOpen, setSignInOpen] = useState(false);
  const [signInEmail, setSignInEmail] = useState("");
  const [signInError, setSignInError] = useState<string | null>(null);
  const [signInLinkSent, setSignInLinkSent] = useState(false);
  const [sendingSignInLink, setSendingSignInLink] = useState(false);
  const busy = useRef(false);
  const accountDataReady = Boolean(account && dataReadyUserId === account.id);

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

  // Keep data from a previous signed-in account out of the next account's local database.
  useEffect(() => {
    if (!account) return;
    void (async () => {
      const synced = await getMeta(db, "syncedUserId");
      if (synced === account.id) {
        setDataReadyUserId(account.id);
        void syncNow();
        return;
      }
      try {
        if (synced) {
          const tables = [...recordTables(db), db.prefs, db.tombstones];
          await db.transaction("rw", tables, async () => {
            await Promise.all(tables.map((table) => table.clear()));
            await db.meta.bulkDelete(["lastPushedAt", "lastPulledAt", "lastSyncAt"]);
          });
        } else {
          const tables = [...recordTables(db), db.prefs];
          const count = (await Promise.all(tables.map((table) => table.count()))).reduce((sum, value) => sum + value, 0);
          if (count > 0) {
            setMerge({ count });
            return;
          }
        }
        await setMeta(db, "syncedUserId", account.id);
        await firstSync();
        setDataReadyUserId(account.id);
      } catch {
        setSync("error");
        toast("Could not prepare this account's local data. Reload the page to try again.");
      }
    })();
  }, [account, firstSync, syncNow, toast]);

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
    await authSignOut({ redirect: false, redirectTo: "/login" });
    setAccount(null);
    setSync("idle");
    router.replace("/login");
  }, [router]);

  const signIn = useCallback(() => {
    setSignInEmail("");
    setSignInError(null);
    setSignInLinkSent(false);
    setSignInOpen(true);
  }, []);

  const sendSignInLink = useCallback(async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSendingSignInLink(true);
    setSignInError(null);
    try {
      const result = await authSignIn("nodemailer", {
        email: signInEmail.trim(),
        redirect: false,
        redirectTo: "/profile",
      });
      if (!result?.ok || !result.url) {
        setSignInError("We couldn’t send the sign-in link. Please try again later.");
        return;
      }
      setSignInLinkSent(true);
    } catch {
      setSignInError("We couldn’t send the sign-in link. Please try again later.");
    } finally {
      setSendingSignInLink(false);
    }
  }, [signInEmail]);

  const value = useMemo<AccountCtx>(
    () => ({ authAvailable, account, accountDataReady, loading, sync, lastSyncAt, signIn, signOut, refresh, syncNow }),
    [authAvailable, account, accountDataReady, loading, sync, lastSyncAt, signIn, signOut, refresh, syncNow],
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      <Modal open={signInOpen} onClose={() => setSignInOpen(false)} label="Sign in or create an account">
        {signInLinkSent ? (
          <>
            <h2>Check your email</h2>
            <p>If that address can receive email, a sign-in link is on its way. Open the link within 15 minutes. Your first sign-in creates your private tracker account.</p>
            <div style={{ display: "flex", justifyContent: "end", marginTop: 12 }}>
              <button type="button" className="btn pri" onClick={() => setSignInOpen(false)}>Done</button>
            </div>
          </>
        ) : (
          <>
            <h2>Sign in or create an account</h2>
            <p>Enter your email and we’ll send a one-time sign-in link. No password is needed.</p>
            <form onSubmit={sendSignInLink}>
              <label>
                Email address
                <input
                  type="email"
                  autoComplete="email"
                  required
                  maxLength={254}
                  value={signInEmail}
                  onChange={(event) => setSignInEmail(event.target.value)}
                />
              </label>
              {signInError && <p role="alert" className="hint">{signInError}</p>}
              <div style={{ display: "flex", justifyContent: "end", gap: 8, marginTop: 12 }}>
                <button type="button" className="btn" onClick={() => setSignInOpen(false)} disabled={sendingSignInLink}>
                  Cancel
                </button>
                <button type="submit" className="btn pri" disabled={sendingSignInLink}>
                  {sendingSignInLink ? "Sending…" : "Email me a sign-in link"}
                </button>
              </div>
            </form>
          </>
        )}
      </Modal>
      <Modal open={merge !== null} onClose={() => setMerge(null)} label="Add your data to your account">
        <h2>Continue with your account</h2>
        <p>Found {merge?.count} local records or preferences in this browser. Add them to your account? Records already in your account are matched, so nothing is duplicated.</p>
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
              if (!account) return;
              await setMeta(db, "syncedUserId", account.id);
              await firstSync();
              setDataReadyUserId(account.id);
              toast(`Signed in. ${n} local records and preferences synced.`);
            }}
          >
            Add {merge?.count} to my account
          </button>
        </div>
      </Modal>
      {account && !["/login", "/signup", "/forgot-password", "/reset-password", "/verify-email"].includes(pathname) && (
        <ProfileEditor
          key={`${account.id}:${account.firstName ?? ""}:${account.lastName ?? ""}:${account.email ?? ""}:${account.currentCompany ?? ""}`}
          account={account}
          open={!loading && (!account.firstName?.trim() || !account.lastName?.trim())}
          onSaved={async () => {
            await refresh();
            if (pathname === "/profile") router.replace("/");
          }}
        />
      )}
    </Ctx.Provider>
  );
}
