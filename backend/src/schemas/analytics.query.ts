import { z } from "zod";

const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "must be YYYY-MM-DD")
  .refine((s) => !Number.isNaN(new Date(s).getTime()), "must be a valid date");

export const analyticsQuerySchema = z
  .object({
    from: day.optional(),
    to: day.optional(),
  })
  .refine((v) => !v.from || !v.to || v.from <= v.to, {
    message: "from must not be after to",
  });

export type AnalyticsQuery = z.infer<typeof analyticsQuerySchema>;