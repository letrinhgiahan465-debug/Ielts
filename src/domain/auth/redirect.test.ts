import { describe, expect, it } from "vitest";
import { isGuestOnlyPath, isPublicPath, safeNextPath } from "./redirect";

describe("safeNextPath", () => {
  it("keeps same-site paths with query and hash", () => {
    expect(safeNextPath("/learn/hello?x=1#top")).toBe("/learn/hello?x=1#top");
  });
  it.each<[string | undefined, string]>([
    ["https://evil.example/", "absolute URL"],
    ["//evil.example/path", "protocol-relative"],
    ["/\\evil.example", "backslash trick"],
    ["javascript:alert(1)", "javascript URL"],
    ["dashboard", "relative path"],
    ["/ok\r\nSet-Cookie: x", "header injection"],
    ["", "empty"],
    [undefined, "missing"],
  ])("falls back for %s (%s)", (input) => {
    expect(safeNextPath(input, "/dashboard")).toBe("/dashboard");
  });
});

describe("route access", () => {
  it("treats login, register, password reset request, landing, callback and legal as public", () => {
    for (const p of ["/", "/login", "/register", "/forgot-password", "/auth/callback", "/legal"]) expect(isPublicPath(p)).toBe(true);
  });
  it("protects learner, admin and reset-password pages", () => {
    for (const p of ["/dashboard", "/learn", "/learn/x", "/admin", "/admin/users", "/reset-password", "/onboarding", "/vocabulary", "/loginx"]) {
      expect(isPublicPath(p)).toBe(false);
    }
  });
  it("sends signed-in users away from guest pages only", () => {
    expect(isGuestOnlyPath("/login")).toBe(true);
    expect(isGuestOnlyPath("/")).toBe(true);
    expect(isGuestOnlyPath("/dashboard")).toBe(false);
    expect(isGuestOnlyPath("/reset-password")).toBe(false);
  });
});
