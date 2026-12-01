import type { StageName } from "./types";

/** Colour class per stage, from the prototype's CLS map. */
export const STAGE_CLASS: Record<StageName, string> = {
  Wishlist: "mg",
  Applied: "bl",
  "Follow-up": "am",
  Screening: "vi",
  Interviewing: "te",
  Offer: "gr",
  Accepted: "gr",
  Rejected: "rd",
  Withdrawn: "gy",
  Ghosted: "dk",
};

export const CLOSED_STAGES: StageName[] = ["Accepted", "Rejected", "Withdrawn", "Ghosted"];

/** Stage tiles on Today, in the prototype's order (Follow-up only when switched on). */
export function todayTileStages(followUpStage: boolean): StageName[] {
  return [
    "Wishlist",
    "Applied",
    ...(followUpStage ? (["Follow-up"] as StageName[]) : []),
    "Screening",
    "Interviewing",
    "Offer",
    "Rejected",
    "Ghosted",
  ];
}
