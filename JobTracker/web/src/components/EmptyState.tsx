"use client";

import { db } from "@/lib/db";
import { loadSampleData } from "@/lib/sample";
import { useAppUI } from "./AppUI";
import { useToast } from "./Toast";

/** Empty state with "Add your first job" and "Load sample data" (RICE-POT I: every list). */
export function EmptyState({ title, text }: { title: string; text: string }) {
  const toast = useToast();
  const { openAdd } = useAppUI();
  const load = async () => {
    const n = await loadSampleData(db);
    toast(n ? `Loaded ${n} sample applications.` : "Sample data is already loaded.");
  };
  return (
    <div className="card emptyc">
      <h2>{title}</h2>
      <p className="sub" style={{ marginBottom: 16 }}>
        {text}
      </p>
      <div style={{ display: "flex", gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
        <button type="button" className="btn pri" onClick={openAdd}>
          + Add your first job
        </button>
        <button type="button" className="btn" onClick={load}>
          Load sample data
        </button>
      </div>
    </div>
  );
}
