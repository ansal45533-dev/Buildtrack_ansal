import jwt from "jsonwebtoken";
import type { Request, Response, NextFunction } from "express";
import { prisma } from "../lib/prisma.js";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";

export type RoleName = "SITE_USER" | "SUPERVISOR" | "ADMIN";

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: RoleName;
}

export async function authenticate(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    throw new AppError(401, "UNAUTHENTICATED", "Missing or malformed Authorization header");
  }
  const token = header.slice("Bearer ".length).trim();

  let userId: number;
  try {
    const payload = jwt.verify(token, env.jwtSecret, { algorithms: ["HS256"] });
    if (typeof payload === "string" || !payload.sub) {
      throw new Error("Unexpected token payload");
    }
    userId = Number(payload.sub);
    if (!Number.isInteger(userId)) {
      throw new Error("Invalid subject");
    }
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      throw new AppError(401, "TOKEN_EXPIRED", "Token has expired, please log in again");
    }
    throw new AppError(401, "INVALID_TOKEN", "Invalid token");
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, role: true },
  });
  if (!user) {
    throw new AppError(401, "INVALID_TOKEN", "Invalid token");
  }

  res.locals.user = user satisfies AuthUser;
  next();
}

export function requireRole(...allowed: RoleName[]) {
  return (_req: Request, res: Response, next: NextFunction): void => {
    const user = res.locals.user as AuthUser | undefined;
    if (!user) {
      throw new AppError(401, "UNAUTHENTICATED", "Authentication required");
    }
    if (!allowed.includes(user.role)) {
      throw new AppError(403, "FORBIDDEN", "You do not have permission to perform this action");
    }
    next();
  };
}