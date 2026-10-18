import { z } from "zod";
import { round3 } from "../services/stock.calc.js";

export const MOVEMENT_TYPES = [
  "RECEIPT",
  "USAGE",
  "RETURN_TO_STORE",
  "RETURN_TO_SUPPLIER",
  "DAMAGED",
] as const;

// strictObject: unknown keys (like currentStock or createdBy) are rejected, not ignored.
export const createMovementSchema = z.strictObject({
  type: z.enum(MOVEMENT_TYPES),
  quantity: z
    .number()
    .positive()
    .max(1_000_000)
    .refine((q) => Math.round(q * 1000) >= 1, "must be at least 0.001")
    .transform(round3),
  unit: z.string().trim().min(1).optional(),
  date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}/, "must start with YYYY-MM-DD")
    .transform((value, ctx) => {
      const d = new Date(value);
      if (Number.isNaN(d.getTime())) {
        ctx.addIssue({ code: "custom", message: "must be a valid date" });
        return z.NEVER;
      }
      return d;
    }),
  reference: z.string().trim().max(100).optional(),
  note: z.string().trim().max(200).optional(),
});

export type CreateMovementInput = z.infer<typeof createMovementSchema>;