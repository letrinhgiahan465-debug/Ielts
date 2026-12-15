import { z } from "zod";

/** Input validation for user and role management (checked again in SQL). */

const uuid = z.uuid("Invalid id.");

const optionalText = (max = 2000) =>
  z
    .string()
    .trim()
    .max(max, `Max ${max} characters.`)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional()
    .transform((v) => v ?? null);

export const setRoleInput = z.object({
  user_id: uuid,
  role: z.enum(["learner", "content_editor", "reviewer", "admin"]),
  reason: z.string().trim().min(5, "Give a short reason (at least 5 characters).").max(500),
});

export const qualificationInput = z.object({
  user_id: uuid,
  qualification: z.enum(["english_specialist", "vietnamese_reviewer"]),
  granted: z.coerce.boolean(),
  note: optionalText(500),
});
