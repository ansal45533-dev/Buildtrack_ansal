import type { Request, Response, NextFunction } from "express";
import { AppError } from "../utils/AppError.js";

export function notFoundHandler(_req: Request, _res: Response, next: NextFunction): void {
  next(new AppError(404, "NOT_FOUND", "The requested resource was not found"));
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  const requestId = res.locals.requestId as string | undefined;

  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: { code: err.code, message: err.message, request_id: requestId },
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