import { AppError } from "./AppError.js";

export function parseId(value: unknown, label = "id"): number {
  const n = Number(value);
  if (!Number.isInteger(n) || n <= 0) {
    throw new AppError(400, "VALIDATION_ERROR", `${label} must be a positive integer`);
  }
  return n;
}