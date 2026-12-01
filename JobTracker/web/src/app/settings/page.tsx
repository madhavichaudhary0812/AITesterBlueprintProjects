"use client";

import { useEffect, useState } from "react";
import { ConfirmDialog, type ConfirmButton } from "@/components/ConfirmDialog";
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
          <div className="rowx">
            <div>
              <b>Guest mode</b>
              <p>Your data is only in this browser. Sign in with Google to back it up, use it on other devices and get Gmail reminders.</p>
            </div>
            <button type="button" className="btn pri" disabled title="Coming in milestone 4">
              Sign in with Google
            </button>
          </div>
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
          <p className="hint">Connected access is set up in milestone 4.</p>
        </div>

        <div className="card">
          <h2>Your data</h2>
          <p className="hint" style={{ marginBottom: 8 }}>
            Private by design: everything is stored in this browser (IndexedDB). Nothing is sent to a server until you sign in.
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
              <p>{prefs.lastBackupAt ? `Last backup: ${formatDay(new Date(prefs.lastBackupAt))}` : "Last backup: never · guests should back up regularly"}</p>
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
            <button type="button" className="btn danger" disabled title="Coming in milestone 4">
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
