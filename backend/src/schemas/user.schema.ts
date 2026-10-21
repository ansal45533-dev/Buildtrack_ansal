import { z } from "zod";

const ROLES = ["SITE_USER", "SUPERVISOR", "ADMIN"] as const;

// bcrypt reads only the first 72 bytes, so longer passwords are refused instead of silently cut.
const passwordSchema = z
  .string()
  .min(10, "must be at least 10 characters")
  .refine((p) => Buffer.byteLength(p, "utf8") <= 72, "must be at most 72 bytes")
  .refine((p) => /[A-Za-z]/.test(p), "must contain a letter")
  .refine((p) => /\d/.test(p), "must contain a number");

export const createUserSchema = z.strictObject({
  name: z.string().trim().min(1).max(100),
  email: z
    .email()
    .refine((v) => v.length <= 200, "is too long")
    .transform((v) => v.toLowerCase()),
  password: passwordSchema,
  role: z.enum(ROLES),
});

export const updateUserSchema = z
  .strictObject({
    name: z.string().trim().min(1).max(100).optional(),
    role: z.enum(ROLES).optional(),
  })
  .refine((v) => Object.keys(v).length > 0, {
    message: "Provide at least one field to update",
  });

export const resetPasswordSchema = z.strictObject({
  password: passwordSchema,
});

export const addMemberSchema = z.strictObject({
  userId: z.number().int().positive(),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;