import type { Request, Response } from "express";
import type { AuthUser } from "../middleware/auth.js";
import * as movementsService from "../services/movements.service.js";
import * as historyService from "../services/movementHistory.service.js";
import type { CreateMovementInput } from "../schemas/movement.schema.js";
import { historyQuerySchema } from "../schemas/history.query.js";
import { AppError } from "../utils/AppError.js";
import { formatZodError } from "../utils/formatZodError.js";
import { parseId } from "../utils/parseId.js";

export async function postMovement(req: Request, res: Response): Promise<void> {
  const user = res.locals.user as AuthUser;
  const materialId = parseId(req.params.id, "material id");
  const result = await movementsService.recordMovement(user, materialId, req.body as CreateMovementInput);
  res.status(201).json(result);
}

export async function getMovements(req: Request, res: Response): Promise<void> {
  const user = res.locals.user as AuthUser;
  const materialId = parseId(req.params.id, "material id");
  const parsed = historyQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    throw new AppError(400, "VALIDATION_ERROR", formatZodError(parsed.error));
  }
  const result = await historyService.listMovements(user, materialId, parsed.data);
  res.status(200).json(result);
}