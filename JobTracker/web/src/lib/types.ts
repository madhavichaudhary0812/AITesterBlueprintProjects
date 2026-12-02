export const STAGES = [
  "Wishlist",
  "Applied",
  "Follow-up",
  "Screening",
  "Interviewing",
  "Offer",
  "Accepted",
  "Rejected",
  "Withdrawn",
  "Ghosted",
] as const;
export type StageName = (typeof STAGES)[number];

export type LocationType = "Remote" | "Hybrid" | "On-site";
export type EmploymentType = "Full-time" | "Part-time" | "Contract" | "Internship";
export type Priority = 1 | 2 | 3;
export type ReferralStatus = "None" | "Asked" | "Agreed" | "Submitted";
export type Theme = "light" | "dark" | "system";

/** Fields every record carries so it can sync later (PRD: Data model). */
export interface SyncFields {
  id: string;
  updatedAt: string;
  deleted: boolean;
  isSample: boolean;
}

/** Calendar dates are stored as YYYY-MM-DD; timestamps as ISO strings in UTC. */
export interface Application extends SyncFields {
  company: string;
  role: string;
  url?: string;
  locationType: LocationType;
  city?: string;
  source: string;
  employmentType: EmploymentType;
  deadline?: string;
  appliedAt?: string;
  stage: StageName;
  priority: Priority;
  salaryMin?: number;
  salaryMax?: number;
  salaryText?: string;
  expectedCtc?: string;
  offeredCtc?: string;
  noticePeriod?: string;
  referral?: string;
  resume?: string;
  tags: string[];
  notes?: string;
  nextAction?: string;
  industry?: string;
  offerReplyBy?: string;
  reason?: string;
  sortOrder: number;
  lastActivityAt: string;
  archivedAt?: string;
}

export interface StageEvent extends SyncFields {
  applicationId: string;
  fromStage: StageName | null;
  toStage: StageName;
  changedAt: string;
}

export type ActivityKind = "created" | "edited" | "note" | "imported";

/** Timeline entries other than stage changes (PRD: ActivityEvent table). */
export interface ActivityEvent extends SyncFields {
  applicationId: string;
  kind: ActivityKind;
  detail: string;
  at: string;
}

export interface Interview extends SyncFields {
  applicationId: string;
  round: string;
  mode: string;
  startsAt: string;
  interviewer: string;
  notes: string;
  selfRating?: number;
  result?: string;
  nextRound?: string;
  questions?: InterviewQuestion[];
}

export const INTERVIEW_QUESTION_CATEGORIES = [
  "HR",
  "Technical",
  "Java",
  "Programming/Coding",
  "System Design",
  "Managerial",
  "Behavioural",
  "Final",
  "Other",
] as const;
export type InterviewQuestionCategory = (typeof INTERVIEW_QUESTION_CATEGORIES)[number];
export const INTERVIEW_ROUND_TYPES = [
  "HR",
  "Technical",
  "System Design",
  "Managerial",
  "Behavioural",
  "Final",
  "Other",
] as const;
export type InterviewRoundType = (typeof INTERVIEW_ROUND_TYPES)[number];
export type InterviewQuestionDifficulty = "Easy" | "Medium" | "Hard";

/** Personal interview notes sync as part of the private Interview record; never shared by default. */
export interface InterviewQuestion {
  id: string;
  category: InterviewQuestionCategory;
  question: string;
  answer: string;
  difficulty?: InterviewQuestionDifficulty;
  feedback?: string;
  prepNotes?: string;
  askedAt?: string;
}

export interface SharedInterviewQuestion {
  id: string;
  category: InterviewQuestionCategory;
  question: string;
  difficulty?: InterviewQuestionDifficulty;
  submittedAt: string;
}

export interface Contact extends SyncFields {
  name: string;
  company: string;
  role: string;
  lastContactedAt: string;
  referralStatus: ReferralStatus;
}

export interface Offer extends SyncFields {
  applicationId: string;
  base: number;
  bonus: number;
  stock: number;
  noticePeriod: string;
  joiningDate: string;
  location: string;
  deadline: string;
  benefits: string;
}

export interface ResumeVersion extends SyncFields {
  label: string;
  targetRole: string;
  skillsFocus: string;
  preferred: boolean;
}

export interface Task extends SyncFields {
  applicationId?: string;
  title: string;
  detail?: string;
  dueAt?: string;
  doneAt?: string;
}

export interface Goal extends SyncFields {
  title: string;
  done: boolean;
  automatic: boolean;
  progress?: number;
  target?: number;
  unit?: string;
}

export type ReminderType =
  | "followUp7"
  | "followUp14"
  | "deadline3"
  | "deadline1"
  | "interview24h"
  | "interview1h"
  | "thankYou"
  | "stale"
  | "ghosted"
  | "reconnect"
  | "offerDeadline"
  | "task"
  | "custom"
  | "backup";

export type ReminderStatus = "pending" | "done" | "snoozed" | "cancelled";

export interface Reminder extends SyncFields {
  type: ReminderType;
  targetType: "application" | "interview" | "contact" | "task" | "account";
  targetId: string;
  applicationId?: string;
  dueAt: string;
  status: ReminderStatus;
  snoozedUntil?: string;
  note?: string;
  shownAt?: string;
  readAt?: string;
  dismissedAt?: string;
  doneAt?: string;
}

export type ReminderRuleKey =
  | "followUp"
  | "deadline"
  | "interview"
  | "thankYou"
  | "stale"
  | "ghosted"
  | "reconnect"
  | "offerDeadline";

export interface Prefs {
  id: "prefs";
  updatedAt: string;
  timezone: string;
  reminderTime: string;
  quietStart: string;
  quietEnd: string;
  followUpStage: boolean;
  weeklyGoal: number;
  rules: Record<ReminderRuleKey, boolean>;
  lastBackupAt?: string;
  /** "Not now" on the alerts card hides it until this time (P2). */
  alertsSnoozedUntil?: string;
  /** Browser pop-ups on or off (the browser permission is separate). */
  popups: boolean;
  /** Local time of the daily digest email (PRD module 4). */
  digestTime: string;
}
