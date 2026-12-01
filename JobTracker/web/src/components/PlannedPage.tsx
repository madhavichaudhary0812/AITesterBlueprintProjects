"use client";

import { useApplications } from "@/lib/hooks";
import { EmptyState } from "./EmptyState";
import { PageHeader } from "./PageHeader";

/** A page whose content is built in a later milestone: header from the prototype plus an empty state. */
export function PlannedPage({ title, sub, milestone }: { title: string; sub: string; milestone: number }) {
  const apps = useApplications();
  return (
    <section className="view">
      <PageHeader title={title} sub={sub} />
      {apps && apps.length === 0 ? (
        <EmptyState title="Start your job search here" text="Add a job, install the extension, or load sample data to look around. Everything stays in this browser until you sign in." />
      ) : (
        <p className="hint">This page is built in milestone {milestone}.</p>
      )}
    </section>
  );
}
