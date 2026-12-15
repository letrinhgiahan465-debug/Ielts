import { describe, expect, it } from "vitest";
import { APP_ROLES, can, checkRoleChange, permissionsFor } from "./roles";

describe("permissions", () => {
  it("gives learners no admin permissions", () => {
    expect(permissionsFor("learner")).toEqual([]);
    expect(can("learner", "admin.access")).toBe(false);
  });

  it("lets editors draft and submit but not publish or manage users", () => {
    expect(can("content_editor", "content.edit")).toBe(true);
    expect(can("content_editor", "content.submit")).toBe(true);
    expect(can("content_editor", "content.publish")).toBe(false);
    expect(can("content_editor", "content.review")).toBe(false);
    expect(can("content_editor", "users.manage_roles")).toBe(false);
  });

  it("lets reviewers publish and archive but not manage users or curriculum structure", () => {
    expect(can("reviewer", "content.publish")).toBe(true);
    expect(can("reviewer", "content.archive")).toBe(true);
    expect(can("reviewer", "users.manage_roles")).toBe(false);
    expect(can("reviewer", "curriculum.manage_structure")).toBe(false);
    expect(can("reviewer", "audit.read")).toBe(false);
  });

  it("gives admins every permission", () => {
    expect(permissionsFor("admin").length).toBeGreaterThan(permissionsFor("reviewer").length);
    expect(can("admin", "users.manage_roles")).toBe(true);
  });

  it("denies everything to missing roles", () => {
    expect(can(null, "admin.access")).toBe(false);
    expect(can(undefined, "content.edit")).toBe(false);
  });

  it("is monotonic: each role has at least the permissions of the one before", () => {
    for (let i = 1; i < APP_ROLES.length; i++) {
      const lower = permissionsFor(APP_ROLES[i - 1]!);
      const higher = new Set(permissionsFor(APP_ROLES[i]!));
      expect(lower.every((p) => higher.has(p))).toBe(true);
    }
  });
});

describe("role changes", () => {
  const base = { actorId: "a", actorRole: "admin" as const, targetId: "b", currentRole: "learner" as const, newRole: "reviewer" as const, adminCount: 1 };

  it("allows an admin to promote a learner", () => {
    expect(checkRoleChange(base)).toEqual({ ok: true });
  });
  it("refuses non-admins", () => {
    expect(checkRoleChange({ ...base, actorRole: "reviewer" })).toMatchObject({ ok: false, code: "forbidden" });
  });
  it("refuses removing the last admin", () => {
    expect(checkRoleChange({ ...base, currentRole: "admin", newRole: "reviewer" })).toMatchObject({ ok: false, code: "last_admin" });
  });
  it("allows demoting an admin when another remains", () => {
    expect(checkRoleChange({ ...base, currentRole: "admin", newRole: "reviewer", adminCount: 2 })).toEqual({ ok: true });
  });
  it("refuses self-demotion", () => {
    expect(checkRoleChange({ ...base, targetId: "a", currentRole: "admin", newRole: "learner", adminCount: 3 })).toMatchObject({ ok: false, code: "self_demotion" });
  });
  it("refuses no-op changes", () => {
    expect(checkRoleChange({ ...base, newRole: "learner" })).toMatchObject({ ok: false, code: "same_role" });
  });
});
