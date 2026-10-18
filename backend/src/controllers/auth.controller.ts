import type { Request, Response } from "express";
import * as authService from "../services/auth.service.js";
import type { AuthUser } from "../middleware/auth.js";

export async function postLogin(req: Request, res: Response): Promise<void> {
  const { email, password } = req.body as { email: string; password: string };
  const result = await authService.login(email, password);
  res.status(200).json(result);
}

export function getMe(_req: Request, res: Response): void {
  const user = res.locals.user as AuthUser;
  res.status(200).json({ user });
}