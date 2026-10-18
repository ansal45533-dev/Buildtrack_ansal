import type { Request, Response } from "express";
import type { AuthUser } from "../middleware/auth.js";
import * as editService from "../services/movementEdit.service.js";
import type { UpdateMovementInput } from "../schemas/movement.schema.js";
import { AppError } from "../utils/AppError.js";
import { parseId } from "../utils/parseId.js";

export async function putMovement(req: Request, res: Response): Promise<void> {
  const user = res.locals.user as AuthUser;
  const id = parseId(req.params.id, "movement id");
  const result = await editService.updateMovement(user, id, req.body as UpdateMovementInput);
  res.status(200).json(result);
}

export async function removeMovement(req: Request, res: Response): Promise<void> {
  const user = res.locals.user as AuthUser;
  const id = parseId(req.params.id, "movement id");
  if (req.query.confirm !== "true") {
    throw new AppError(
      400,
      "CONFIRMATION_REQUIRED",
      "Deleting a movement needs confirmation: add ?confirm=true"
    );
  }
  const result = await editService.deleteMovement(user, id);
  res.status(200).json(result);
}