import type { Request, Response } from "express";
import type { AuthUser } from "../middleware/auth.js";
import * as membersService from "../services/members.service.js";
import { parseId } from "../utils/parseId.js";

export async function getMembers(req: Request, res: Response): Promise<void> {
  const user = res.locals.user as AuthUser;
  const projectId = parseId(req.params.id, "project id");
  res.status(200).json(await membersService.listMembers(user, projectId));
}

export async function postMember(req: Request, res: Response): Promise<void> {
  const user = res.locals.user as AuthUser;
  const projectId = parseId(req.params.id, "project id");
  const { userId } = req.body as { userId: number };
  res.status(201).json(await membersService.addMember(user, projectId, userId));
}

export async function deleteMember(req: Request, res: Response): Promise<void> {
  const user = res.locals.user as AuthUser;
  const projectId = parseId(req.params.id, "project id");
  const userId = parseId(req.params.userId, "user id");
  res.status(200).json(await membersService.removeMember(user, projectId, userId));
}