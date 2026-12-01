import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  createApplication,
  deleteApplication,
  findDuplicate,
  moveApplication,
  restoreApplication,
  undoMove,
  updateApplication,
  validateApplication,
  type ApplicationInput,
} from "@/lib/applications";
import { parseCsv, parseCsvDate, toCsv } from "@/lib/csv";
import { createDb, type JobTrackerDb } from "@/lib/db";
import { applyBackup, guessMapping, makeBackup, planImport, readBackup, readCsv, runImport } from "@/lib/importExport";
import { loadSampleData } from "@/lib/sample";
import { sourceFromUrl } from "@/lib/sources";

let db: JobTrackerDb;
let n = 0;
beforeEach(() => {
  db = createDb(`tracker-${++n}`);
});
afterEach(async () => {
  await db.delete();
});

const job = (x: Partial<ApplicationInput> = {}): ApplicationInput => ({
  company: "Acme",
  role: "QA Engineer",
  stage: "Wishlist",
  source: "Company site",
  locationType: "Remote",
  employmentType: "Full-time",
  ...x,
});

describe("L1: source detected from the link", () => {
  it.each([
    ["https://www.naukri.com/job-listings-qa-123", "Naukri"],
    ["https://boards.greenhouse.io/northwind/jobs/2231", "Greenhouse"],
    ["https://jobs.lever.co/acme/123", "Lever"],
    ["https://www.linkedin.com/jobs/view/1", "LinkedIn"],
    ["https://acme.wd5.myworkdayjobs.com/x", "Workday"],
    ["https://careers.acme.com/qa", "Company site"],
  ])("%s → %s", (url, source) => {
    expect(sourceFromUrl(url)).toBe(source);
  });
});

describe("validation (same rules for Add job and the detail panel)", () => {
  it("E1: company and role are required", () => {
    expect(validateApplication({ company: " ", role: "QA" }).company).toBe("Company is required");
    expect(validateApplication({ company: "Acme", role: "" }).role).toBe("Role is required");
  });
  it("salary minimum must not exceed maximum", () => {
    expect(validateApplication({ company: "A", role: "B", salaryMin: 30, salaryMax: 20 }).salaryMin).toBeDefined();
    expect(validateApplication({ company: "A", role: "B", salaryMin: 20, salaryMax: 30 })).toEqual({});
  });
  it("applied date can't be in the future", () => {
    const today = new Date(2026, 11, 2);
    expect(validateApplication({ company: "A", role: "B", appliedAt: new Date(2026, 11, 3, 12).toISOString() }, today).appliedAt).toBe("Applied date can't be in the future");
    expect(validateApplication({ company: "A", role: "B", appliedAt: new Date(2026, 11, 2, 12).toISOString() }, today)).toEqual({});
  });
  it("E1: a blocked save changes nothing", async () => {
    const { app } = await createApplication(db, job());
    const errs = await updateApplication(db, app.id, { company: "" });
    expect(errs.company).toBe("Company is required");
    expect((await db.applications.get(app.id))?.company).toBe("Acme");
  });
});

describe("A1: applied date", () => {
  it("is set when a Wishlist job moves to Applied, and stays editable", async () => {
    const { app } = await createApplication(db, job());
    expect(app.appliedAt).toBeUndefined();
    await moveApplication(db, app.id, "Applied");
    const moved = await db.applications.get(app.id);
    expect(moved?.appliedAt).toBeDefined();
    const yesterday = new Date(Date.now() - 864e5).toISOString();
    expect(await updateApplication(db, app.id, { appliedAt: yesterday })).toEqual({});
    expect((await db.applications.get(app.id))?.appliedAt).toBe(yesterday);
  });
  it("is set when a job is created in Applied", async () => {
    const { app } = await createApplication(db, job({ stage: "Applied" }));
    expect(app.appliedAt).toBeDefined();
  });
  it("every move is logged, and Undo restores the job", async () => {
    const { app } = await createApplication(db, job({ stage: "Applied" }));
    const prev = await moveApplication(db, app.id, "Screening");
    expect(await db.stageEvents.where("applicationId").equals(app.id).count()).toBe(2);
    await undoMove(db, prev!);
    expect((await db.applications.get(app.id))?.stage).toBe("Applied");
    expect(await db.stageEvents.where("applicationId").equals(app.id).count()).toBe(1);
  });
});

describe("X1: delete and Undo", () => {
  it("restores the job unchanged with its history", async () => {
    const { app } = await createApplication(db, job({ stage: "Applied" }), { interview: { round: "Technical", startsAt: new Date().toISOString() } });
    await moveApplication(db, app.id, "Interviewing");
    const before = await db.applications.get(app.id);
    const bundle = await deleteApplication(db, app.id);
    expect(await db.applications.get(app.id)).toBeUndefined();
    expect(await db.interviews.count()).toBe(0);
    await restoreApplication(db, bundle!);
    expect(await db.applications.get(app.id)).toEqual(before);
    expect(await db.stageEvents.where("applicationId").equals(app.id).count()).toBe(2);
    expect(await db.interviews.count()).toBe(1);
  });
});

describe("duplicates", () => {
  it("matches the same company + role ignoring case and spaces", async () => {
    const { app } = await createApplication(db, job());
    expect(findDuplicate([app], " acme ", "qa engineer")?.id).toBe(app.id);
    expect(findDuplicate([app], "Acme", "SDET")).toBeUndefined();
  });
});

describe("CSV", () => {
  it("parses quotes, commas, newlines and an Excel BOM", () => {
    expect(parseCsv('﻿a,b\r\n"x, y","say ""hi"""\n"multi\nline",2\n')).toEqual([
      ["a", "b"],
      ["x, y", 'say "hi"'],
      ["multi\nline", "2"],
    ]);
    expect(parseCsv(toCsv([["a,b", 'q"'], ["1", ""]]))).toEqual([["a,b", 'q"'], ["1", ""]]);
  });

  it("I2: 05/03/2026 is 5 March 2026 in DD/MM/YYYY, and 3 May in MM/DD/YYYY", () => {
    expect(parseCsvDate("05/03/2026", "DD/MM/YYYY")).toBe("2026-03-05");
    expect(parseCsvDate("05/03/2026", "MM/DD/YYYY")).toBe("2026-05-03");
    expect(parseCsvDate("31/02/2026", "DD/MM/YYYY")).toBeNull();
    expect(parseCsvDate("2026-03-05", "DD/MM/YYYY")).toBe("2026-03-05");
  });

  it("I1: 100 rows with 3 bad dates → 97 imported, 3 in the error report", async () => {
    const lines = ["Company,Role,Applied"];
    for (let i = 1; i <= 100; i++) lines.push(`Company ${i},Role ${i},${[10, 50, 90].includes(i) ? "32/13/2026" : "05/03/2026"}`);
    const text = lines.join("\n");
    const preview = readCsv(text, text.length);
    const mapping = guessMapping(preview.headers);
    const plan = planImport(preview.rows, mapping, "DD/MM/YYYY", [], new Date(2026, 11, 2));
    expect(plan.valid).toHaveLength(97);
    expect(plan.errors.map((e) => e.line)).toEqual([11, 51, 91]);
    expect(await runImport(db, plan)).toBe(97);
    const one = await db.applications.where("company").equals("Company 1").first();
    expect(one?.stage).toBe("Applied");
    expect(new Date(one!.appliedAt!).getMonth()).toBe(2);
  });

  it("flags duplicates instead of importing them twice", async () => {
    await createApplication(db, job());
    const text = "Company,Role\nAcme,QA Engineer\nGlobex,SDET\nglobex,sdet";
    const preview = readCsv(text, text.length);
    const plan = planImport(preview.rows, guessMapping(preview.headers), "DD/MM/YYYY", await db.applications.toArray());
    expect(plan.valid.map((v) => v.company)).toEqual(["Globex"]);
    expect(plan.duplicates).toHaveLength(2);
  });

  it("rejects files over 5,000 rows", () => {
    const text = ["Company,Role", ...Array.from({ length: 5001 }, (_, i) => `C${i},R`)].join("\n");
    expect(readCsv(text, text.length).error).toContain("5,000");
  });
});

describe("JSON backup", () => {
  it("round-trips with merge (no duplicates) and replace", async () => {
    await loadSampleData(db, new Date(2026, 11, 2));
    const backup = await makeBackup(db);
    const parsed = readBackup(JSON.stringify(backup));
    expect(parsed.backup?.schema).toBe(1);
    expect(await applyBackup(db, parsed.backup!, "merge")).toBe(0);
    expect(await db.applications.count()).toBe(18);
    await createApplication(db, job());
    await applyBackup(db, parsed.backup!, "replace");
    expect(await db.applications.count()).toBe(18);
  });
  it("rejects files that are not backups", () => {
    expect(readBackup("not json").error).toBe("That file isn’t valid JSON.");
    expect(readBackup('{"a":1}').error).toBe("No applications found in that backup.");
  });
});
