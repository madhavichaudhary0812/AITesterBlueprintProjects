"use client";

import { usePathname, useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { StageName } from "@/lib/types";
import { AddJobDialog } from "./AddJobDialog";
import { JobDrawer } from "./JobDrawer";
import { ShortcutsDialog } from "./ShortcutsDialog";

interface AppUI {
  openAdd: () => void;
  openJob: (id: string) => void;
  closeJob: () => void;
  showShortcuts: () => void;
  query: string;
  setQuery: (q: string) => void;
  stageFilter: StageName | "";
  setStageFilter: (s: StageName | "") => void;
}

const Ctx = createContext<AppUI | null>(null);

export function useAppUI(): AppUI {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAppUI must be used inside AppUIProvider");
  return c;
}

const inField = (t: EventTarget | null) => t instanceof HTMLElement && (/INPUT|TEXTAREA|SELECT/.test(t.tagName) || t.isContentEditable);

/** Add job dialog, job drawer, shortcuts and search shared by every page. Keys: N new job, / search, ? shortcuts, Esc close. */
export function AppUIProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const [addOpen, setAddOpen] = useState(false);
  const [jobId, setJobId] = useState<string | null>(null);
  const [keysOpen, setKeysOpen] = useState(false);
  const [query, setQueryState] = useState("");
  const [stageFilter, setStageFilter] = useState<StageName | "">("");

  const setQuery = useCallback(
    (q: string) => {
      setQueryState(q);
      if (path !== "/table") router.push("/table");
    },
    [path, router],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setJobId(null);
        return;
      }
      if (inField(e.target) || document.querySelector("dialog[open]") || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "n" || e.key === "N") {
        e.preventDefault();
        setAddOpen(true);
      } else if (e.key === "/") {
        e.preventDefault();
        if (path !== "/table") router.push("/table");
        setTimeout(() => document.getElementById("tq")?.focus(), 50);
      } else if (e.key === "?") {
        e.preventDefault();
        setKeysOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [path, router]);

  const value = useMemo<AppUI>(
    () => ({
      openAdd: () => setAddOpen(true),
      openJob: (id) => setJobId(id),
      closeJob: () => setJobId(null),
      showShortcuts: () => setKeysOpen(true),
      query,
      setQuery,
      stageFilter,
      setStageFilter,
    }),
    [query, setQuery, stageFilter],
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      <AddJobDialog open={addOpen} onClose={() => setAddOpen(false)} onOpenJob={(id) => setJobId(id)} />
      <JobDrawer id={jobId} onClose={() => setJobId(null)} />
      <ShortcutsDialog open={keysOpen} onClose={() => setKeysOpen(false)} />
    </Ctx.Provider>
  );
}
