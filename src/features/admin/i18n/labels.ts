import type { BadgeTone } from "@/components/ui/badge";
import type { AppRole } from "@/domain/admin/roles";
import type { ContentStatus, WorkflowAction } from "@/domain/admin/workflow";

export const STATUS_META: Record<ContentStatus, { label: string; tone: BadgeTone }> = {
  draft: { label: "Draft", tone: "neutral" },
  in_review: { label: "In review", tone: "butter" },
  published: { label: "Published", tone: "mint" },
  archived: { label: "Archived", tone: "outline" },
};

export const ACTION_LABEL: Record<WorkflowAction | "discard", string> = {
  submit: "Submit for review",
  withdraw: "Withdraw",
  reject: "Request changes",
  approve: "Approve and publish",
  archive: "Archive",
  restore: "Restore as draft",
  discard: "Discard changes",
};

export const ROLE_LABEL: Record<AppRole, string> = {
  learner: "Learner",
  content_editor: "Content editor",
  reviewer: "Reviewer",
  admin: "Administrator",
};

export const QUALIFICATION_LABEL = {
  english_specialist: "Qualified IELTS teacher",
  vietnamese_reviewer: "Vietnamese reviewer",
} as const;

export const SOURCE_LABEL = {
  original: "Shino original practice",
  simulated_exam: "Simulated test (unofficial)",
} as const;

export const formatDateTime = (iso: string | null | undefined) =>
  iso
    ? new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Ho_Chi_Minh" }).format(new Date(iso))
    : "—";
