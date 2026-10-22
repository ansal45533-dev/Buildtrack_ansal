import type { Request, Response, NextFunction } from "express";
import { AppError } from "../utils/AppError.js";

export function notFoundHandler(_req: Request, _res: Response, next: NextFunction): void {
  next(new AppError(404, "NOT_FOUND", "The requested resource was not found"));
}

// Errors thrown by the JSON body parser are the client's mistake, not ours.
function bodyParserError(err: unknown): AppError | null {
  const type =
    typeof err === "object" && err !== null ? (err as { type?: unknown }).type : undefined;
  if (type === "entity.parse.failed") {
    return new AppError(400, "INVALID_JSON", "The request body is not valid JSON");
  }
  if (type === "entity.too.large") {
    return new AppError(413, "PAYLOAD_TOO_LARGE", "The request body is too large");
  }
  return null;
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  const requestId = res.locals.requestId as string | undefined;

  const known = err instanceof AppError ? err : bodyParserError(err);
  if (known) {
    res.status(known.statusCode).json({
      error: { code: known.code, message: known.message, request_id: requestId },
    });
    return;
  }

  // Unexpected error: log details on the server, hide them from the client.
  console.error(`[${requestId}] Unexpected error:`, err);
  res.status(500).json({
    error: {
      code: "INTERNAL_ERROR",
      message: "Something went wrong on the server",
      request_id: requestId,
    },
  });
}