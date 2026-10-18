import { z } from "zod";

export const createSupplierSchema = z.object({
  name: z.string().trim().min(1).max(100),
  contact: z.string().trim().max(200).optional(),
});

export const updateSupplierSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    contact: z.string().trim().max(200),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, {
    message: "Provide at least one field to update",
  });

export type CreateSupplierInput = z.infer<typeof createSupplierSchema>;
export type UpdateSupplierInput = z.infer<typeof updateSupplierSchema>;