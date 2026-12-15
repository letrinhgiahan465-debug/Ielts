/**
 * Editorial workflow for curriculum content.
 *
 *   draft ──submit──▶ in_review ──approve──▶ published ──archive──▶ archived
 *     ▲                  │                                              │
 *     └──reject/withdraw─┘                                              │
 *     └───────────────────────────────restore───────────────────────────┘
 *
 * Content that is already published is never edited in place. Edits are saved
 * as a revision (its own draft → in_review → published cycle); learners keep
 * seeing the published version until the revision is approved.
 *
 * The SQL functions transition_content() and transition_revision() in
 * supabase/migrations/20261209110100_admin_workflow.sql are the authority.
 * This mirror only decides which buttons the UI shows; keep the two in sync
 * (supabase/tests/workflow.test.sql exercises every transition).
 */
import { can, type AppRole, type Permission } from "./roles";

export const CONTENT_STATUSES = ["draft", "in_review", "published", "archived"] as const;
export type ContentStatus = (typeof CONTENT_STATUSES)[number];

export const WORKFLOW_ACTIONS = ["submit", "withdraw", "reject", "approve", "archive", "restore"] as const;
export type WorkflowAction = (typeof WORKFLOW_ACTIONS)[number];

export interface Transition {
  from: ContentStatus;
  action: WorkflowAction;
  to: ContentStatus;
  permission: Permission;
  /** Reject must explain what to fix. */
  requiresNote: boolean;
}

export const CONTENT_TRANSITIONS: readonly Transition[] = [
  { from: "draft", action: "submit", to: "in_review", permission: "content.submit", requiresNote: false },
  { from: "in_review", action: "withdraw", to: "draft", permission: "content.submit", requiresNote: false },
  { from: "in_review", action: "reject", to: "draft", permission: "content.review", requiresNote: true },
  { from: "in_review", action: "approve", to: "published", permission: "content.publish", requiresNote: false },
  { from: "published", action: "archive", to: "archived", permission: "content.archive", requiresNote: false },
  { from: "archived", action: "restore", to: "draft", permission: "content.archive", requiresNote: false },
];

export type TransitionCheck =
  | { ok: true; to: ContentStatus; selfApproved: boolean }
  | {
      ok: false;
      code: "invalid_transition" | "forbidden" | "note_required" | "own_submission" | "not_submitter";
      message: string;
    };

export function checkTransition(input: {
  role: AppRole;
  actorId: string;
  from: ContentStatus;
  action: WorkflowAction;
  submittedBy: string | null;
  note?: string | null;
}): TransitionCheck {
  const t = CONTENT_TRANSITIONS.find((x) => x.from === input.from && x.action === input.action);
  if (!t) {
    return {
      ok: false,
      code: "invalid_transition",
      message: `Cannot ${input.action} content that is ${input.from.replace("_", " ")}.`,
    };
  }
  if (!can(input.role, t.permission)) {
    return { ok: false, code: "forbidden", message: "Your role does not allow this action." };
  }
  if (t.requiresNote && !(input.note && input.note.trim().length >= 5)) {
    return { ok: false, code: "note_required", message: "Explain what needs to change (at least 5 characters)." };
  }
  // Only the person who submitted can withdraw, unless a reviewer pulls it back.
  if (input.action === "withdraw" && input.submittedBy !== input.actorId && !can(input.role, "content.review")) {
    return { ok: false, code: "not_submitter", message: "Only the person who submitted this can withdraw it." };
  }
  const isOwn = input.submittedBy !== null && input.submittedBy === input.actorId;
  // Four-eyes rule: reviewers cannot approve their own work. Admins can (so a
  // one-person team can publish) and the audit log records it as self-approved.
  if (input.action === "approve" && isOwn && input.role !== "admin") {
    return {
      ok: false,
      code: "own_submission",
      message: "Someone else must review content you submitted.",
    };
  }
  return { ok: true, to: t.to, selfApproved: input.action === "approve" && isOwn };
}

export function availableActions(input: {
  role: AppRole;
  actorId: string;
  status: ContentStatus;
  submittedBy: string | null;
}): WorkflowAction[] {
  return CONTENT_TRANSITIONS.filter((t) => t.from === input.status)
    .filter((t) => checkTransition({ ...input, from: input.status, action: t.action, note: "placeholder" }).ok)
    .map((t) => t.action);
}

/** Who can change the fields of an item, and where the change is stored. */
export function editMode(status: ContentStatus): "direct" | "revision" | "locked" {
  switch (status) {
    case "draft":
      return "direct";
    case "published":
      return "revision";
    case "in_review":
    case "archived":
      return "locked";
  }
}
