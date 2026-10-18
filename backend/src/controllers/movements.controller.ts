import type { Request, Response } from "express";
import type { AuthUser } from "../middleware/auth.js";
import * as movementsService from "../services/movements.service.js";
import type { CreateMovementInput } from "../schemas/movement.schema.js";
import { parseId } from "../utils/parseId.js";

export async function postMovement(req: Request, res: Response): Promise<void> {
  const user = res.locals.user as AuthUser;
  const materialId = parseId(req.params.id, "material id");
  const result = await movementsService.recordMovement(user, materialId, req.body as CreateMovementInput);
  res.status(201).json(result);
}