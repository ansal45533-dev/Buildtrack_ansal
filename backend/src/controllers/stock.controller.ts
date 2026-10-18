import type { Request, Response } from "express";
import type { AuthUser } from "../middleware/auth.js";
import { getProjectStock } from "../services/projectStock.service.js";
import { stockQuerySchema } from "../schemas/stock.query.js";
import { AppError } from "../utils/AppError.js";
import { formatZodError } from "../utils/formatZodError.js";
import { parseId } from "../utils/parseId.js";

export async function getStock(req: Request, res: Response): Promise<void> {
  const user = res.locals.user as AuthUser;
  const projectId = parseId(req.params.id, "project id");
  const parsed = stockQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    throw new AppError(400, "VALIDATION_ERROR", formatZodError(parsed.error));
  }
  const result = await getProjectStock(user, projectId, parsed.data);
  res.status(200).json(result);
}