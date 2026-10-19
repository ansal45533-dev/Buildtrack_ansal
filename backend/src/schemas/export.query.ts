import { z } from "zod";
import { MOVEMENT_TYPES } from "./movement.schema.js";

const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "must be YYYY-MM-DD")
  .refine((s) => !Number.isNaN(new Date(s).getTime()), "must be a valid date");

export const exportQuerySchema = z
  .object({
    report: z.enum(["movements", "summary"]).default("movements"),
    from: day.optional(),
    to: day.optional(),
    type: z.enum(MOVEMENT_TYPES).optional(),
    materialId: z.coerce.number().int().positive().optional(),
  })
  .refine((v) => !v.from || !v.to || v.from <= v.to, {
    message: "from must not be after to",
  });

export type ExportQuery = z.infer<typeof exportQuerySchema>;