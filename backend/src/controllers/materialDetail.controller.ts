import type { Request, Response } from "express";
import type { AuthUser } from "../middleware/auth.js";
import { getMaterialDetail } from "../services/materialDetail.service.js";
import { parseId } from "../utils/parseId.js";

export async function getMaterial(req: Request, res: Response): Promise<void> {
  const user = res.locals.user as AuthUser;
  const id = parseId(req.params.id, "material id");
  const detail = await getMaterialDetail(user, id);
  res.status(200).json(detail);
}