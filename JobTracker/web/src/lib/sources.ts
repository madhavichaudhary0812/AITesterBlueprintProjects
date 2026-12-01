/** Job sources detected from a link (PRD module 2, "Source detected from the link"), from the prototype's SRC table. */
interface SourceDef {
  test: RegExp;
  name: string;
  icon: string;
  color: string;
}

const SOURCES: SourceDef[] = [
  { test: /linkedin\./, name: "LinkedIn", icon: "in", color: "#0a66c2" },
  { test: /naukri\./, name: "Naukri", icon: "Na", color: "#4a90e2" },
  { test: /indeed\./, name: "Indeed", icon: "Id", color: "#2557a7" },
  { test: /foundit\.|monsterindia/, name: "Foundit", icon: "Fo", color: "#6e3fd1" },
  { test: /instahyre/, name: "Instahyre", icon: "IH", color: "#1b9a8c" },
  { test: /cutshort/, name: "Cutshort", icon: "Cs", color: "#00a37b" },
  { test: /hirist/, name: "Hirist", icon: "Hi", color: "#c05a00" },
  { test: /internshala/, name: "Internshala", icon: "IS", color: "#008bdc" },
  { test: /wellfound|angel\.co/, name: "Wellfound", icon: "W", color: "#111111" },
  { test: /glassdoor/, name: "Glassdoor", icon: "Gd", color: "#0caa41" },
  { test: /greenhouse\.io/, name: "Greenhouse", icon: "Gh", color: "#1f7a5c" },
  { test: /lever\.co/, name: "Lever", icon: "Lv", color: "#3b3b3b" },
  { test: /myworkdayjobs|workday/, name: "Workday", icon: "Wd", color: "#0875e1" },
  { test: /ashbyhq/, name: "Ashby", icon: "As", color: "#5b4bdb" },
  { test: /smartrecruiters/, name: "SmartRecruiters", icon: "SR", color: "#c5163b" },
  { test: /icims/, name: "iCIMS", icon: "iC", color: "#2a62b8" },
  { test: /taleo/, name: "Taleo", icon: "Ta", color: "#c74634" },
  { test: /bamboohr/, name: "BambooHR", icon: "Bh", color: "#73c41d" },
  { test: /zoho/, name: "Zoho Recruit", icon: "Zo", color: "#e42527" },
  { test: /freshteam/, name: "Freshteam", icon: "Ft", color: "#25c16f" },
];

const OTHER: Record<string, { icon: string; color: string }> = {
  Referral: { icon: "Rf", color: "#e0115f" },
  "Company site": { icon: "⌂", color: "#5f6b85" },
};

export const SOURCE_NAMES: string[] = [...SOURCES.map((s) => s.name), "Referral", "Company site"];

/** Source for a job link; anything not recognised is "Company site". */
export function sourceFromUrl(url: string): string {
  const u = url.toLowerCase();
  return SOURCES.find((s) => s.test.test(u))?.name ?? "Company site";
}

export function sourceIcon(name: string): { icon: string; color: string } {
  const s = SOURCES.find((x) => x.name === name);
  if (s) return { icon: s.icon, color: s.color };
  return OTHER[name] ?? { icon: name.slice(0, 2), color: "#5f6b85" };
}

/** Sites that need a login, so the page can't be read (PRD module 3). */
export function needsLogin(source: string): boolean {
  return source === "LinkedIn";
}
