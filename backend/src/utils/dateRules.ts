import { AppError } from "./AppError.js";

const FUTURE_TOLERANCE_MS = 24 * 60 * 60 * 1000;

export function assertNotTooFarInFuture(date: Date): void {
  if (date.getTime() > Date.now() + FUTURE_TOLERANCE_MS) {
    throw new AppError(400, "VALIDATION_ERROR", "date is too far in the future");
  }
}