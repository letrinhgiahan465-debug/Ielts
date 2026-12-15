import { describe, expect, it } from "vitest";
import { availableActions, checkTransition, editMode } from "./workflow";

const editor = { role: "content_editor" as const, actorId: "ed" };
const reviewer = { role: "reviewer" as const, actorId: "rv" };
const admin = { role: "admin" as const, actorId: "ad" };

describe("content workflow", () => {
  it("lets an editor submit a draft", () => {
    expect(checkTransition({ ...editor, from: "draft", action: "submit", submittedBy: null })).toMatchObject({ ok: true, to: "in_review" });
  });

  it("does not let an editor approve", () => {
    expect(checkTransition({ ...editor, from: "in_review", action: "approve", submittedBy: "x" })).toMatchObject({ ok: false, code: "forbidden" });
  });

  it("lets a reviewer approve someone else's submission", () => {
    expect(checkTransition({ ...reviewer, from: "in_review", action: "approve", submittedBy: "ed" })).toMatchObject({ ok: true, to: "published", selfApproved: false });
  });

  it("enforces the four-eyes rule for reviewers", () => {
    expect(checkTransition({ ...reviewer, from: "in_review", action: "approve", submittedBy: "rv" })).toMatchObject({ ok: false, code: "own_submission" });
  });

  it("lets an admin self-approve and flags it", () => {
    expect(checkTransition({ ...admin, from: "in_review", action: "approve", submittedBy: "ad" })).toMatchObject({ ok: true, selfApproved: true });
  });

  it("requires a note to reject", () => {
    expect(checkTransition({ ...reviewer, from: "in_review", action: "reject", submittedBy: "ed", note: "" })).toMatchObject({ ok: false, code: "note_required" });
    expect(checkTransition({ ...reviewer, from: "in_review", action: "reject", submittedBy: "ed", note: "Tone mark on hǎo is wrong" })).toMatchObject({ ok: true, to: "draft" });
  });

  it("never publishes a draft directly", () => {
    expect(checkTransition({ ...admin, from: "draft", action: "approve", submittedBy: null })).toMatchObject({ ok: false, code: "invalid_transition" });
  });

  it("only lets the submitter or a reviewer withdraw", () => {
    expect(checkTransition({ ...editor, from: "in_review", action: "withdraw", submittedBy: "someone" })).toMatchObject({ ok: false, code: "not_submitter" });
    expect(checkTransition({ ...editor, from: "in_review", action: "withdraw", submittedBy: "ed" })).toMatchObject({ ok: true });
    expect(checkTransition({ ...reviewer, from: "in_review", action: "withdraw", submittedBy: "ed" })).toMatchObject({ ok: true });
  });

  it("archives and restores", () => {
    expect(checkTransition({ ...reviewer, from: "published", action: "archive", submittedBy: null })).toMatchObject({ ok: true, to: "archived" });
    expect(checkTransition({ ...reviewer, from: "archived", action: "restore", submittedBy: null })).toMatchObject({ ok: true, to: "draft" });
    expect(checkTransition({ ...editor, from: "published", action: "archive", submittedBy: null })).toMatchObject({ ok: false, code: "forbidden" });
  });

  it("lists the buttons each role should see", () => {
    expect(availableActions({ ...editor, status: "draft", submittedBy: null })).toEqual(["submit"]);
    expect(availableActions({ ...editor, status: "published", submittedBy: null })).toEqual([]);
    expect(availableActions({ ...reviewer, status: "in_review", submittedBy: "ed" })).toEqual(["withdraw", "reject", "approve"]);
    expect(availableActions({ ...reviewer, status: "in_review", submittedBy: "rv" })).toEqual(["withdraw", "reject"]);
  });

  it("routes edits by status", () => {
    expect(editMode("draft")).toBe("direct");
    expect(editMode("published")).toBe("revision");
    expect(editMode("in_review")).toBe("locked");
    expect(editMode("archived")).toBe("locked");
  });
});
