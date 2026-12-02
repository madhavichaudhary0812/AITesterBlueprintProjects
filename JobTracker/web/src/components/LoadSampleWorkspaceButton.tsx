"use client";

import { db } from "@/lib/db";
import { loadSampleData } from "@/lib/sample";
import { useToast } from "./Toast";

export function LoadSampleWorkspaceButton({ label = "Load QA sample data" }: { label?: string }) {
  const toast = useToast();
  return (
    <button
      type="button"
      className="btn"
      onClick={async () => {
        await loadSampleData(db);
        toast("QA sample workspace is ready. Existing records were kept.");
      }}
    >
      {label}
    </button>
  );
}
