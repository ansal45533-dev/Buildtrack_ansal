import { z } from "zod";
import { MOVEMENT_TYPES } from "./movement.schema.js";

const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "must be YYYY-MM-DD")
  .refine((s) => !Number.isNaN(new Date(s).getTime()), "must be a valid date");

export const historyQuerySchema = z
  .object({
    from: day.optional(),
    to: day.optional(),
    type: z.enum(MOVEMENT_TYPES).optional(),
    limit: z.coerce.number().int().min(1).max(200).default(50),
    offset: z.coerce.number().int().min(0).default(0),
  })
  .refine((v) => !v.from || !v.to || v.from <= v.to, {
    message: "from must not be after to",
  });

export type HistoryQuery = z.infer<typeof historyQuerySchema>;