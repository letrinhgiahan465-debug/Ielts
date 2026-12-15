import { describe, expect, it } from "vitest";
import { qualificationInput, setRoleInput } from "./users";

const id = "6f1c2a4e-0b7d-4c1e-9a3f-2d5e8b7c6a10";

describe("user management input", () => {
  it("needs a known role and a real reason", () => {
    expect(setRoleInput.safeParse({ user_id: id, role: "admin", reason: "Runs the site" }).success).toBe(true);
    expect(setRoleInput.safeParse({ user_id: id, role: "owner", reason: "Runs the site" }).success).toBe(false);
    expect(setRoleInput.safeParse({ user_id: id, role: "admin", reason: "ok" }).success).toBe(false);
    expect(setRoleInput.safeParse({ user_id: "nope", role: "admin", reason: "Runs the site" }).success).toBe(false);
  });
  it("accepts only IELTS-era qualifications", () => {
    expect(qualificationInput.safeParse({ user_id: id, qualification: "english_specialist", granted: true }).success).toBe(true);
    expect(qualificationInput.safeParse({ user_id: id, qualification: "chinese_specialist", granted: true }).success).toBe(false);
  });
});
