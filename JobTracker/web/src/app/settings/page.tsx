"use client";

import { useEffect, useState } from "react";
import { ConfirmDialog, type ConfirmButton } from "@/components/ConfirmDialog";
import { useAccount } from "@/components/Account";
import { ProfileEditor } from "@/components/ProfileEditor";
import { ImportDialog } from "@/components/ImportDialog";
import { NotificationSettings } from "@/components/NotificationSettings";
import { PageHeader } from "@/components/PageHeader";
import { useToast } from "@/components/Toast";
import { db } from "@/lib/db";
import { useApplications, usePrefs } from "@/lib/hooks";
import { REMINDER_RULES, TIMEZONES, updatePrefs } from "@/lib/prefs";
import { clearAllRecords, loadSampleData, removeSampleData, restoreSnapshot, takeSnapshot } from "@/lib/sample";
import { applyTheme, readTheme } from "@/lib/theme";
import { formatDay } from "@/lib/dates";
import { applicationsCsv, download, makeBackup } from "@/lib/importExport";
import type { Theme } from "@/lib/types";

interface Confirm {
  title: string;
  body: string;
  buttons: ConfirmButton[];
}

export default function SettingsPage() {
  const prefs = usePrefs();
  const apps = useApplications() ?? [];
  const toast = useToast();
  const [theme, setTheme] = useState<Theme>("light");
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const { account, authAvailable, signIn, signOut, refresh } = useAccount();

  const toggleEmail = async (on: boolean) => {
    const r = await fetch("/api/account", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ emailReminders: on }) });
    if (r.ok) {
      await refresh();
      toast(on ? "Reminder emails are on." : "Reminder emails are off.");
    } else toast("Couldn’t change reminder emails. Try again.");
  };

  const deleteAccount = () =>
    setConfirm({
      title: "Delete your account?",
      body: "This removes every application, interview, contact, offer and reminder from the cloud and this browser, and revokes Google access. It can’t be undone.",
      buttons: [
        { label: "Keep account" },
        {
          label: "Delete everything",
          primary: true,
          onClick: async () => {
            const r = await fetch("/api/account", { method: "DELETE" });
            if (!r.ok) {
              toast("Couldn’t delete the account. Try again.");
              return;
            }
            await clearAllRecords(db);
            await db.meta.clear();
            await db.tombstones.clear();
            await refresh();
            toast("Your account and all its data were deleted.");
          },
        },
      ],
    });
  const stamp = () => new Date().toISOString().slice(0, 10);

  const backupJson = async () => {
    download(`job-tracker-backup-${stamp()}.json`, JSON.stringify(await makeBackup(db), null, 1), "application/json");
    await updatePrefs(db, { lastBackupAt: new Date().toISOString() });
    toast("Downloaded a JSON backup (schema 1).");
  };
  const backupCsv = async () => {
    download(`job-tracker-${stamp()}.csv`, applicationsCsv(apps), "text/csv;charset=utf-8");
    await updatePrefs(db, { lastBackupAt: new Date().toISOString() });
    toast(`Downloaded ${apps.length} applications as CSV.`);
  };

  // Theme lives in localStorage, which only exists in the browser.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setTheme(readTheme()), []);

  const onTheme = (t: Theme) => {
    setTheme(t);
    applyTheme(t);
  };

  const loadSample = async () => {
    const n = await loadSampleData(db);
    toast(n ? `Loaded ${n} sample applications.` : "Sample data is already loaded.");
  };

  const removeSample = async () => {
    const snap = await takeSnapshot(db);
    const n = await removeSampleData(db);
    toast(`Removed ${n} sample records. Your own jobs were kept.`, () => restoreSnapshot(db, snap));
  };

  const clearAll = () =>
    setConfirm({
      title: "Clear all records?",
      body: `This deletes all ${apps.length} applications in this browser. Download a JSON backup first if you might want them back.`,
      buttons: [
        { label: "Keep them" },
        {
          label: "Clear all",
          primary: true,
          onClick: async () => {
            const snap = await takeSnapshot(db);
            await clearAllRecords(db);
            toast("All records cleared.", () => restoreSnapshot(db, snap));
          },
        },
      ],
    });

  return (
    <section className="view">
      <PageHeader title="Settings" sub="Account, reminders, notifications, connected access and your data." />
      <div className="set">
        <div className="card">
          <h2>Account</h2>
          {account ? (
            <>
              <div className="rowx">
                <div>
                  <b>{[account.firstName, account.lastName].filter(Boolean).join(" ") || "Complete your profile"}</b>
                  <p>Signed in as {account.email}. Data syncs across your devices.</p>
                  {account.pendingEmail && <p className="hint">Confirm the link sent to {account.pendingEmail} to change your sign-in email.</p>}
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <button type="button" className="btn" onClick={() => setProfileOpen(true)}>Edit profile</button>
                  <button type="button" className="btn" onClick={signOut}>Sign out</button>
                </div>
              </div>
              <ProfileEditor
                key={`${account.id}:${account.firstName ?? ""}:${account.lastName ?? ""}:${account.email ?? ""}`}
                account={account}
                open={profileOpen}
                onClose={() => setProfileOpen(false)}
                onSaved={async () => {
                  setProfileOpen(false);
                  await refresh();
                }}
              />
            </>
          ) : (
            <div className="rowx">
              <div>
                <b>Guest mode</b>
                <p>Your data is only in this browser. Sign in with email to back it up, use it on other devices and get Gmail reminders.</p>
              </div>
              <button type="button" className="btn pri" onClick={signIn} disabled={!authAvailable} title={authAvailable ? undefined : "Email sign-in isn’t set up on this server yet"}>
                Sign in or create account
              </button>
            </div>
          )}
        </div>

        <div className="card">
          <h2>Appearance and board</h2>
          <div className="rowx">
            <div>
              <b>Theme</b>
              <p>Remembered on this device.</p>
            </div>
            <select aria-label="Theme" value={theme} onChange={(e) => onTheme(e.target.value as Theme)} style={{ maxWidth: 180 }}>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
              <option value="system">Follow system</option>
            </select>
          </div>
          <div className="rowx">
            <div>
              <b>Follow-up stage on the board</b>
              <p>Adds a “Follow-up” column for jobs where you pinged a recruiter or referral.</p>
            </div>
            <input
              type="checkbox"
              className="sw"
              aria-label="Follow-up stage"
              checked={prefs.followUpStage}
              onChange={async (e) => {
                const on = e.target.checked;
                await updatePrefs(db, { followUpStage: on });
                toast(`Follow-up stage ${on ? "added to" : "removed from"} the board.`);
              }}
            />
          </div>
        </div>

        <div className="card">
          <h2>Reminder rules</h2>
          {REMINDER_RULES.map((r) => (
            <div className="rowx" key={r.key}>
              <div>
                <b>{r.name}</b>
                <p>{r.detail}</p>
              </div>
              <input
                type="checkbox"
                className="sw"
                aria-label={r.name}
                checked={prefs.rules[r.key]}
                onChange={async (e) => {
                  const on = e.target.checked;
                  await updatePrefs(db, { rules: { ...prefs.rules, [r.key]: on } });
                  toast(`${r.name} reminders ${on ? "on" : "off"}.`);
                }}
              />
            </div>
          ))}
        </div>

        <div className="card">
          <h2>Timing</h2>
          <div className="two">
            <label>
              Reminder time
              <input type="time" value={prefs.reminderTime} onChange={(e) => updatePrefs(db, { reminderTime: e.target.value })} />
            </label>
            <label>
              Quiet hours from
              <input type="time" value={prefs.quietStart} onChange={(e) => updatePrefs(db, { quietStart: e.target.value })} />
            </label>
            <label>
              Quiet hours to
              <input type="time" value={prefs.quietEnd} onChange={(e) => updatePrefs(db, { quietEnd: e.target.value })} />
            </label>
            <label>
              Daily digest at
              <input type="time" value={prefs.digestTime} onChange={(e) => updatePrefs(db, { digestTime: e.target.value })} />
            </label>
            <label>
              Timezone
              <select value={prefs.timezone} onChange={(e) => updatePrefs(db, { timezone: e.target.value })}>
                {TIMEZONES.map((tz) => (
                  <option key={tz}>{tz}</option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="card">
          <h2>Notifications</h2>
          <NotificationSettings />
        </div>

        <div className="card">
          <h2>Connected access</h2>
          {account ? (
            <>
              <div className="rowx">
                <div>
                  <b>Email account</b>
                  <p>Verified email · since {formatDay(new Date(account.memberSince))}</p>
                </div>
                <button type="button" className="btn sm" onClick={signOut}>
                  Sign out
                </button>
              </div>
              <div className="rowx">
                <div>
                  <b>Reminder emails</b>
                  <p>{account.emailAvailable ? `Sent to ${account.email} · one-click unsubscribe in every email` : "Email sending isn’t set up on this server yet"}</p>
                </div>
                <input type="checkbox" className="sw" aria-label="Reminder emails" checked={account.emailReminders && account.emailAvailable} disabled={!account.emailAvailable} onChange={(e) => toggleEmail(e.target.checked)} />
              </div>
            </>
          ) : (
            <p className="hint">Nothing connected. Sign in with email to back up your data and get reminder emails.</p>
          )}
          <div className="rowx">
            <div>
              <b>Send from my Gmail · Google Calendar sync</b>
              <p>Optional. Available after Google’s app review.</p>
            </div>
            <span className="chip gy">Later</span>
          </div>
        </div>

        <div className="card">
          <h2>Your data</h2>
          <p className="hint" style={{ marginBottom: 8 }}>
            {account ? "Private by design: your data is stored in your account and in this browser. It is never shared or sold." : "Private by design: everything is stored in this browser (IndexedDB). Nothing is sent to a server until you sign in."}
          </p>
          <div className="rowx">
            <div>
              <b>Import CSV or JSON backup</b>
              <p>CSV: preview and map columns. JSON: choose merge or replace.</p>
            </div>
            <label className="btn" style={{ display: "inline-flex" }}>
              Choose file
              <input
                type="file"
                accept=".csv,.json,text/csv,application/json"
                style={{ display: "none" }}
                data-testid="import-file"
                onChange={(e) => {
                  setImportFile(e.target.files?.[0] ?? null);
                  e.target.value = "";
                }}
              />
            </label>
          </div>
          <div className="rowx">
            <div>
              <b>Back up</b>
              <p>{account ? "Cloud backup on. You can also download a copy." : prefs.lastBackupAt ? `Last backup: ${formatDay(new Date(prefs.lastBackupAt))}` : "Last backup: never · guests should back up regularly"}</p>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="button" className="btn" onClick={backupJson}>
                Download JSON backup
              </button>
              <button type="button" className="btn" onClick={backupCsv}>
                Download CSV
              </button>
            </div>
          </div>
          <div className="rowx">
            <div>
              <b>Sample data</b>
              <p>Sample records are tagged, so removing them never touches your own.</p>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button type="button" className="btn" onClick={loadSample}>
                Load sample data
              </button>
              <button type="button" className="btn" onClick={removeSample}>
                Remove sample data
              </button>
            </div>
          </div>
          <div className="rowx">
            <div>
              <b>Clear all records</b>
              <p>Deletes every application in this browser. Back up first.</p>
            </div>
            <button type="button" className="btn danger" onClick={clearAll}>
              Clear all records
            </button>
          </div>
          <div className="rowx">
            <div>
              <b>Delete account</b>
              <p>Removes all cloud data and files and revokes Google access.</p>
            </div>
            <button type="button" className="btn danger" onClick={deleteAccount} disabled={!account} title={account ? undefined : "Sign in to delete your cloud account"}>
              Delete account
            </button>
          </div>
        </div>
      </div>
      <ImportDialog file={importFile} onClose={() => setImportFile(null)} />
      <ConfirmDialog open={confirm !== null} title={confirm?.title ?? ""} body={confirm?.body ?? ""} buttons={confirm?.buttons ?? []} onClose={() => setConfirm(null)} />
    </section>
  );
}
