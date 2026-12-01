"use client";

import { useEffect, useState } from "react";
import type { DateFormat } from "@/lib/csv";
import { db } from "@/lib/db";
import { useApplications } from "@/lib/hooks";
import {
  applyBackup,
  download,
  errorReportCsv,
  guessMapping,
  IMPORT_FIELDS,
  planImport,
  readBackup,
  readCsv,
  runImport,
  type Backup,
  type CsvPreview,
  type ImportField,
  type ImportPlan,
  type Mapping,
} from "@/lib/importExport";
import { Modal } from "./Modal";
import { useToast } from "./Toast";

type State =
  | { kind: "csv"; name: string; preview: CsvPreview }
  | { kind: "csvDone"; plan: ImportPlan; imported: number }
  | { kind: "json"; name: string; backup: Backup }
  | { kind: "error"; message: string };

/** Import CSV (preview, map columns, date format) or a JSON backup (preview, merge or replace). */
export function ImportDialog({ file, onClose }: { file: File | null; onClose: () => void }) {
  return (
    <Modal open={file !== null} onClose={onClose} label="Import" wide>
      {file && <ImportBody file={file} onClose={onClose} />}
    </Modal>
  );
}

function ImportBody({ file, onClose }: { file: File; onClose: () => void }) {
  const apps = useApplications() ?? [];
  const toast = useToast();
  const [state, setState] = useState<State | null>(null);
  const [mapping, setMapping] = useState<Mapping>({});
  const [format, setFormat] = useState<DateFormat>("DD/MM/YYYY");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    void file.text().then((text) => {
      if (!live) return;
      if (/\.json$/i.test(file.name) || file.type === "application/json") {
        const r = readBackup(text);
        setState(r.backup ? { kind: "json", name: file.name, backup: r.backup } : { kind: "error", message: r.error ?? "" });
        return;
      }
      const preview = readCsv(text, file.size);
      if (preview.error) setState({ kind: "error", message: preview.error });
      else {
        setMapping(guessMapping(preview.headers));
        setState({ kind: "csv", name: file.name, preview });
      }
    });
    return () => {
      live = false;
    };
  }, [file]);

  if (state === null) return <p>Reading {file.name}…</p>;

  if (state.kind === "error") {
    return (
      <>
        <h2>Import</h2>
        <p className="rd">{state.message}</p>
        <div style={{ textAlign: "right" }}>
          <button type="button" className="btn" onClick={onClose}>
            Close
          </button>
        </div>
      </>
    );
  }

  if (state.kind === "json") {
    const n = state.backup.tables.applications.length;
    const apply = async (mode: "merge" | "replace") => {
      setBusy(true);
      const added = await applyBackup(db, state.backup, mode);
      onClose();
      toast(mode === "replace" ? `Replaced with ${n} applications.` : `Merged: ${added} added, ${n - added} already here.`);
    };
    return (
      <>
        <h2>Import backup</h2>
        <p>
          {state.name}: {n} applications (schema {state.backup.schema}). Merge with your {apps.length} records, or replace them?
        </p>
        <div style={{ display: "flex", gap: 8, justifyContent: "end", flexWrap: "wrap" }}>
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn" disabled={busy} onClick={() => apply("replace")}>
            Replace
          </button>
          <button type="button" className="btn pri" disabled={busy} onClick={() => apply("merge")}>
            Merge
          </button>
        </div>
      </>
    );
  }

  if (state.kind === "csvDone") {
    const { plan, imported } = state;
    return (
      <>
        <h2>Import finished</h2>
        <p>
          {imported} imported · {plan.duplicates.length} duplicates skipped · {plan.errors.length} rows with errors skipped.
        </p>
        {plan.duplicates.length > 0 && <p className="hint">Already saved: {plan.duplicates.map((d) => `${d.company} · ${d.role}`).join(", ")}</p>}
        <div style={{ display: "flex", gap: 8, justifyContent: "end", flexWrap: "wrap", marginTop: 12 }}>
          {plan.errors.length > 0 && (
            <button type="button" className="btn" onClick={() => download("import-errors.csv", errorReportCsv(plan.errors), "text/csv;charset=utf-8")}>
              Download error report
            </button>
          )}
          <button type="button" className="btn pri" onClick={onClose}>
            Done
          </button>
        </div>
      </>
    );
  }

  const { preview } = state;
  const plan = planImport(preview.rows, mapping, format, apps);
  const missing = mapping.company === undefined || mapping.role === undefined;
  const doImport = async () => {
    setBusy(true);
    const imported = await runImport(db, plan);
    setBusy(false);
    setState({ kind: "csvDone", plan, imported });
    toast(`Imported ${imported} applications.`);
  };

  return (
    <>
      <h2>Import CSV</h2>
      <p className="hint">
        {state.name}: {preview.rows.length} rows. Match each field to a column, then check the preview.
      </p>
      <div className="fgrid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))" }}>
        {IMPORT_FIELDS.map((f) => (
          <label key={f.key}>
            {f.label}
            <select
              aria-label={`Column for ${f.label.replace(" *", "")}`}
              value={mapping[f.key] ?? ""}
              onChange={(e) => setMapping((m) => ({ ...m, [f.key as ImportField]: e.target.value === "" ? undefined : Number(e.target.value) }))}
            >
              <option value="">Not imported</option>
              {preview.headers.map((h, i) => (
                <option key={i} value={i}>
                  {h || `Column ${i + 1}`}
                </option>
              ))}
            </select>
          </label>
        ))}
        <label>
          Date format
          <select aria-label="Date format" value={format} onChange={(e) => setFormat(e.target.value as DateFormat)}>
            <option>DD/MM/YYYY</option>
            <option>MM/DD/YYYY</option>
          </select>
        </label>
      </div>
      <h3>Preview (first 10 rows)</h3>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {preview.headers.map((h, i) => (
                <th key={i}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {preview.rows.slice(0, 10).map((r, i) => (
              <tr key={i}>
                {preview.headers.map((_, j) => (
                  <td key={j}>{r[j] ?? ""}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p style={{ marginTop: 12 }} data-testid="import-summary">
        {missing ? <span className="rd">Choose the columns for company and role.</span> : `${plan.valid.length} ready to import · ${plan.duplicates.length} duplicates · ${plan.errors.length} rows with errors`}
      </p>
      <div style={{ display: "flex", gap: 8, justifyContent: "end", flexWrap: "wrap" }}>
        <button type="button" className="btn" onClick={onClose}>
          Cancel
        </button>
        <button type="button" className="btn pri" disabled={missing || busy || plan.valid.length === 0} onClick={doImport}>
          Import {plan.valid.length} applications
        </button>
      </div>
    </>
  );
}
