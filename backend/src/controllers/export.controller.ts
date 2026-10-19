import type { Request, Response } from "express";
import type { AuthUser } from "../middleware/auth.js";
import { exportProjectCsv } from "../services/export.service.js";
import { exportQuerySchema } from "../schemas/export.query.js";
import { AppError } from "../utils/AppError.js";
import { formatZodError } from "../utils/formatZodError.js";
import { parseId } from "../utils/parseId.js";

export async function getExport(req: Request, res: Response): Promise<void> {
  const user = res.locals.user as AuthUser;
  const projectId = parseId(req.params.id, "project id");
  const parsed = exportQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    throw new AppError(400, "VALIDATION_ERROR", formatZodError(parsed.error));
  }

  const { filename, content } = await exportProjectCsv(user, projectId, parsed.data);

  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.setHeader("Cache-Control", "no-store");
  // The BOM (\uFEFF) makes Excel read the file as UTF-8.
  res.status(200).send("\uFEFF" + content);
}