import { z } from "zod";

export const stockQuerySchema = z.object({
  state: z.enum(["LOW", "NORMAL"]).optional(),
  q: z.string().trim().max(100).optional(),
  supplierId: z.coerce.number().int().positive().optional(),
});

export type StockQuery = z.infer<typeof stockQuerySchema>;