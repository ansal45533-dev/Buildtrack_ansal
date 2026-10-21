import type { Request, Response } from "express";
import type { AuthUser } from "../middleware/auth.js";
import * as usersService from "../services/users.service.js";
import type { CreateUserInput, UpdateUserInput } from "../schemas/user.schema.js";
import { parseId } from "../utils/parseId.js";

export async function getUsers(_req: Request, res: Response): Promise<void> {
  res.status(200).json(await usersService.listUsers());
}

export async function postUser(req: Request, res: Response): Promise<void> {
  const actor = res.locals.user as AuthUser;
  const created = await usersService.createUser(actor, req.body as CreateUserInput);
  res.status(201).json(created);
}

export async function putUser(req: Request, res: Response): Promise<void> {
  const actor = res.locals.user as AuthUser;
  const id = parseId(req.params.id, "user id");
  const updated = await usersService.updateUser(actor, id, req.body as UpdateUserInput);
  res.status(200).json(updated);
}

export async function postUserPassword(req: Request, res: Response): Promise<void> {
  const actor = res.locals.user as AuthUser;
  const id = parseId(req.params.id, "user id");
  const { password } = req.body as { password: string };
  res.status(200).json(await usersService.resetPassword(actor, id, password));
}