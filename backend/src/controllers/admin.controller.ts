import type { Request, Response } from "express";
import type { AuthUser } from "../middleware/auth.js";
import { createBackup } from "../services/backup.service.js";

export async function postBackup(_req: Request, res: Response): Promise<void> {
  const user = res.locals.user as AuthUser;
  const result = await createBackup();
  console.info(`[audit] database backup ${result.filename} created by user ${user.id}`);
  res.status(201).json(result);
}