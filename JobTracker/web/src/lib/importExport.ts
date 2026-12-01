import { createApplication, findDuplicate, validateApplication, hasErrors, type ApplicationInput } from "./applications";
import { CSV_LIMITS, parseCsv, parseCsvDate, toCsv, type DateFormat } from "./csv";
import type { JobTrackerDb } from "./db";
import { recordTables } from "./db";
import { nowIso, toDateKey } from "./dates";
import { sourceFromUrl, SOURCE_NAMES } from "./sources";
import { STAGES, type Application, type EmploymentType, type LocationType, type StageName } from "./types";

/** Fields a CSV column can map to. */
export const IMPORT_FIELDS = [
  { key: "company", label: "Company *" },
  { key: "role", label: "Role *" },
  { key: "stage", label: "Stage" },
  { key: "url", label: "Job link" },
  { key: "source", label: "Source" },
  { key: "locationType", label: "Work mode" },
  { key: "city", label: "City" },
  { key: "employmentType", label: "Employment type" },
  { key: "appliedAt", label: "Applied" },
  { key: "deadline", label: "Apply by" },
  { key: "salaryText", label: "Salary" },
  { key: "resume", label: "Resume used" },
  { key: "notes", label: "Notes" },
  { key: "nextAction", label: "Next action" },
] as const;
export type ImportField = (typeof IMPORT_FIELDS)[number]["key"];
export type Mapping = Partial<Record<ImportField, number>>;

export interface CsvPreview {
  headers: string[];
  rows: string[][];
  error?: string;
}

export function readCsv(text: string, bytes: number): CsvPreview {
  if (bytes > CSV_LIMITS.bytes) return { headers: [], rows: [], error: "The file is larger than 5 MB." };
  const all = parseCsv(text);
  if (all.length < 2) return { headers: [], rows: [], error: "No rows found in this file." };
  const [headers, ...rows] = all;
  if (rows.length > CSV_LIMITS.rows) return { headers, rows: [], error: `The file has ${rows.length} rows; the limit is 5,000.` };
  return { headers, rows };
}

/** Guesses the mapping from header names (export headers and the field labels). */
export function guessMapping(headers: string[]): Mapping {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, "");
  const alias: Record<string, ImportField> = {
    company: "company", role: "role", title: "role", position: "role", stage: "stage", status: "stage", joblink: "url", link: "url", url: "url",
    source: "source", workmode: "locationType", location: "locationType", city: "city", type: "employmentType", employmenttype: "employmentType",
    applied: "appliedAt", dateapplied: "appliedAt", applyby: "deadline", deadline: "deadline", salary: "salaryText", resume: "resume",
    resumeused: "resume", notes: "notes", nextaction: "nextAction",
  };
  const m: Mapping = {};
  headers.forEach((h, i) => {
    const f = alias[norm(h)];
    if (f && m[f] === undefined) m[f] = i;
  });
  return m;
}

export interface RowError {
  line: number;
  reason: string;
  raw: string[];
}

export interface ImportPlan {
  valid: ApplicationInput[];
  duplicates: { line: number; company: string; role: string }[];
  errors: RowError[];
}

const pick = <T extends string>(v: string, options: readonly T[]): T | undefined => options.find((o) => o.toLowerCase() === v.trim().toLowerCase());

/** Validates rows; bad rows are skipped and listed; duplicates flagged, not imported twice (PRD). */
export function planImport(rows: string[][], mapping: Mapping, format: DateFormat, existing: Application[], today = new Date()): ImportPlan {
  const plan: ImportPlan = { valid: [], duplicates: [], errors: [] };
  const seen: Application[] = [...existing];
  rows.forEach((raw, i) => {
    const line = i + 2;
    const get = (f: ImportField) => (mapping[f] === undefined ? "" : (raw[mapping[f]!] ?? "").trim());
    const reasons: string[] = [];
    const dateField = (f: "appliedAt" | "deadline") => {
      const v = get(f);
      if (!v) return undefined;
      const k = parseCsvDate(v, format);
      if (!k) reasons.push(`Invalid ${f === "appliedAt" ? "applied" : "apply-by"} date "${v}"`);
      return k ?? undefined;
    };
    const appliedKey = dateField("appliedAt");
    const deadline = dateField("deadline");
    const url = get("url") || undefined;
    const stageRaw = get("stage");
    const stage = stageRaw ? pick<StageName>(stageRaw, STAGES) : appliedKey ? "Applied" : "Wishlist";
    if (!stage) reasons.push(`Unknown stage "${stageRaw}"`);
    const input: ApplicationInput = {
      company: get("company"),
      role: get("role"),
      stage: stage ?? "Wishlist",
      url,
      source: pick(get("source"), SOURCE_NAMES) ?? (url ? sourceFromUrl(url) : "Company site"),
      locationType: pick<LocationType>(get("locationType"), ["Remote", "Hybrid", "On-site"]) ?? "Remote",
      city: get("city") || undefined,
      employmentType: pick<EmploymentType>(get("employmentType"), ["Full-time", "Part-time", "Contract", "Internship"]) ?? "Full-time",
      appliedAt: appliedKey ? new Date(`${appliedKey}T12:00:00`).toISOString() : undefined,
      deadline,
      salaryText: get("salaryText") || undefined,
      resume: get("resume") || undefined,
      notes: get("notes") || undefined,
      nextAction: get("nextAction") || undefined,
    };
    // Invalid dates were already reported above and left out of `input`.
    reasons.push(...Object.values(validateApplication(input, today)).filter((x): x is string => Boolean(x)));
    if (reasons.length) {
      plan.errors.push({ line, reason: reasons.join("; "), raw });
      return;
    }
    const dup = findDuplicate(seen, input.company, input.role);
    if (dup) {
      plan.duplicates.push({ line, company: input.company, role: input.role });
      return;
    }
    seen.push({ ...input, id: `pending-${line}`, updatedAt: "", deleted: false, isSample: false, sortOrder: 0, lastActivityAt: "", tags: [], priority: 1 });
    plan.valid.push(input);
  });
  return plan;
}

export async function runImport(d: JobTrackerDb, plan: ImportPlan): Promise<number> {
  for (const input of plan.valid) {
    if (hasErrors(validateApplication(input))) continue;
    await createApplication(d, input, { source: "import" });
  }
  return plan.valid.length;
}

export function errorReportCsv(errors: RowError[]): string {
  return toCsv([["Line", "Reason", "Row"], ...errors.map((e) => [e.line, e.reason, e.raw.join(" | ")])]);
}

export const EXPORT_HEADERS = ["Company", "Role", "Stage", "Source", "Applied", "Apply by", "Work mode", "City", "Type", "Salary", "Resume used", "Job link", "Next action", "Notes"];

export function applicationsCsv(apps: Application[]): string {
  return toCsv([
    EXPORT_HEADERS,
    ...apps.map((a) => [a.company, a.role, a.stage, a.source, a.appliedAt ? toDateKey(new Date(a.appliedAt)) : "", a.deadline, a.locationType, a.city, a.employmentType, a.salaryText, a.resume, a.url, a.nextAction, a.notes]),
  ]);
}

/** JSON backup with a schema version (PRD module 12). */
export const BACKUP_SCHEMA = 1;

export interface Backup {
  schema: number;
  exported: string;
  tables: Record<string, unknown[]>;
}

export async function makeBackup(d: JobTrackerDb): Promise<Backup> {
  const tables: Record<string, unknown[]> = {};
  for (const t of recordTables(d)) tables[t.name] = await t.toArray();
  return { schema: BACKUP_SCHEMA, exported: nowIso(), tables };
}

export function readBackup(text: string): { backup?: Backup; error?: string } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { error: "That file isn’t valid JSON." };
  }
  const b = data as Partial<Backup>;
  if (typeof b !== "object" || b === null || typeof b.schema !== "number" || typeof b.tables !== "object" || !Array.isArray(b.tables?.applications)) {
    return { error: "No applications found in that backup." };
  }
  if (b.schema > BACKUP_SCHEMA) return { error: `This backup uses schema ${b.schema}, which is newer than this app supports.` };
  return { backup: b as Backup };
}

/** Replace: every table becomes the backup's contents. Merge: records are matched by ID, newer updatedAt wins. */
export async function applyBackup(d: JobTrackerDb, b: Backup, mode: "merge" | "replace"): Promise<number> {
  let added = 0;
  await d.transaction("rw", recordTables(d), async () => {
    for (const t of recordTables(d)) {
      const rows = (b.tables[t.name] ?? []) as { id: string; updatedAt?: string }[];
      if (mode === "replace") {
        await t.clear();
        await (t as unknown as { bulkPut(r: unknown[]): Promise<unknown> }).bulkPut(rows);
        if (t === d.applications) added = rows.length;
        continue;
      }
      const existing = await (t as unknown as { bulkGet(k: string[]): Promise<({ updatedAt?: string } | undefined)[]> }).bulkGet(rows.map((r) => r.id));
      const keep = rows.filter((r, i) => !existing[i] || (r.updatedAt ?? "") > (existing[i]?.updatedAt ?? ""));
      if (t === d.applications) added = rows.filter((_, i) => !existing[i]).length;
      if (keep.length) await (t as unknown as { bulkPut(r: unknown[]): Promise<unknown> }).bulkPut(keep);
    }
  });
  return added;
}

export function download(name: string, content: string, type: string): void {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
