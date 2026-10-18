import { z } from "zod";

export const UNITS = ["kg", "bag", "piece", "m", "m2", "L"] as const;

export const createMaterialSchema = z.object({
  name: z.string().trim().min(1).max(100),
  unit: z.enum(UNITS),
  reorderLevel: z.number().min(0).max(1_000_000),
  supplierId: z.number().int().positive().nullable().optional(),
});

export const updateMaterialSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    unit: z.enum(UNITS),
    reorderLevel: z.number().min(0).max(1_000_000),
    supplierId: z.number().int().positive().nullable(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, {
    message: "Provide at least one field to update",
  });

export type CreateMaterialInput = z.infer<typeof createMaterialSchema>;
export type UpdateMaterialInput = z.infer<typeof updateMaterialSchema>;