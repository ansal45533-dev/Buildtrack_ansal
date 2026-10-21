import { ApiError } from "../api/client";

export function movementError(err: unknown): string {
  if (err instanceof ApiError) {
    switch (err.code) {
      case "INSUFFICIENT_STOCK":
        return `Not saved: ${err.message}`;
      case "PROJECT_ARCHIVED":
        return "This project is archived and read-only.";
      case "MOVEMENT_NOT_FOUND":
      case "MATERIAL_NOT_FOUND":
        return "This record no longer exists. Refresh the page.";
      case "FORBIDDEN":
        return "You do not have permission to do this.";
      case "CONFIRMATION_REQUIRED":
        return "Deleting needs confirmation.";
      default:
        return err.message;
    }
  }
  return "Something went wrong. Please try again.";
}