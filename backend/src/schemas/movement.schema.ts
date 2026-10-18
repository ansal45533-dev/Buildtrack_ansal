import { z } from "zod";
import { round3 } from "../services/stock.calc.js";

export const MOVEMENT_TYPES = [
  "RECEIPT",
  "USAGE",
  "RETURN_TO_STORE",
  "RETURN_TO_SUPPLIER",
  "DAMAGED",
] as const;

const typeField = z.enum(MOVEMENT_TYPES);

const quantityField = z
  .number()
  .positive()
  .max(1_000_000)
  .refine((q) => Math.round(q * 1000) >= 1, "must be at least 0.001")
  .transform(round3);

const dateField = z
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
  });

const referenceField = z.string().trim().max(100);
const noteField = z.string().trim().max(200);

// strictObject: unknown keys (like currentStock or createdBy) are rejected, not ignored.
export const createMovementSchema = z.strictObject({
  type: typeField,
  quantity: quantityField,
  unit: z.string().trim().min(1).optional(),
  date: dateField,
  reference: referenceField.optional(),
  note: noteField.optional(),
});

// Material and unit can never change. reference/note can be cleared with null.
export const updateMovementSchema = z
  .strictObject({
    type: typeField.optional(),
    quantity: quantityField.optional(),
    date: dateField.optional(),
    reference: referenceField.nullable().optional(),
    note: noteField.nullable().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: "Provide at least one field to update",
  });

export type CreateMovementInput = z.infer<typeof createMovementSchema>;
export type UpdateMovementInput = z.infer<typeof updateMovementSchema>;