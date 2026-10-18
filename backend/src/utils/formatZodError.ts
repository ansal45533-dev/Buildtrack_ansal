import type { ZodError } from "zod";

export function formatZodError(error: ZodError, fallbackPath = "query"): string {
  return error.issues
    .map((i) => `${i.path.map(String).join(".") || fallbackPath}: ${i.message}`)
    .join("; ");
}