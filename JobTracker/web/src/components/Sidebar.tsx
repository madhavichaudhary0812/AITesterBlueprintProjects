"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { startOfWeek } from "@/lib/dates";
import { useApplications, usePrefs } from "@/lib/hooks";
import { useDue } from "@/lib/reminderHooks";

type NavItem = { href: string; label: string } | { group: string };

/** Navigation from the prototype's sidebar. */
const NAV: NavItem[] = [
  { href: "/", label: "Today" },
  { href: "/board", label: "Board" },
  { href: "/table", label: "Table" },
  { href: "/followups", label: "Follow-ups" },
  { href: "/calendar", label: "Calendar" },
  { href: "/insights", label: "Insights" },
  { href: "/goals", label: "Goals" },
  { group: "Details" },
  { href: "/interviews", label: "Interviews" },
  { href: "/question-bank", label: "Question Bank" },
  { href: "/companies", label: "Companies" },
  { href: "/contacts", label: "Contacts" },
  { href: "/resumes", label: "Resumes" },
  { href: "/offers", label: "Offers" },
  { group: "App" },
  { href: "/settings", label: "Settings" },
  { href: "/extension", label: "Extension" },
];

export function Sidebar() {
  const path = usePathname();
  const apps = useApplications() ?? [];
  const { weeklyGoal } = usePrefs();
  const dueCount = useDue().due.length;
  const weekStart = startOfWeek(new Date()).getTime();
  const weekEnd = weekStart + 7 * 864e5;
  const thisWeek = apps.filter((a) => {
    if (!a.appliedAt) return false;
    const t = new Date(a.appliedAt).getTime();
    return t >= weekStart && t < weekEnd;
  }).length;
  const pct = weeklyGoal ? Math.min(100, Math.round((thisWeek / weeklyGoal) * 100)) : 0;

  return (
    <nav className="side" aria-label="Main">
      <div className="brand">Job Tracker By Madhavi</div>
      {NAV.map((item) =>
        "group" in item ? (
          <div key={item.group} className="grp">
            {item.group}
          </div>
        ) : (
          <Link key={item.href} href={item.href} className={path === item.href ? "on" : ""} aria-current={path === item.href ? "page" : undefined}>
            {item.label}
            {item.href === "/" && dueCount > 0 && (
              <span className="cnt" aria-label={`${dueCount} due`}>
                {dueCount}
              </span>
            )}
          </Link>
        ),
      )}
      <div className="goal">
        <b>Weekly goal</b>
        <div className="track" role="progressbar" aria-label="Weekly goal" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
          <i style={{ width: `${pct}%` }} />
        </div>
        <p>
          {thisWeek} of {weeklyGoal} applications this week
        </p>
      </div>
    </nav>
  );
}
