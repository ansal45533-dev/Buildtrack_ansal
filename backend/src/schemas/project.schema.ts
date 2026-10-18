import { z } from "zod";

export const createProjectSchema = z.object({
  name: z.string().trim().min(1).max(100),
  location: z.string().trim().max(200).optional(),
});

export const updateProjectSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    location: z.string().trim().max(200),
    status: z.enum(["ACTIVE", "ARCHIVED"]),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, {
    message: "Provide at least one field to update",
  });

export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;