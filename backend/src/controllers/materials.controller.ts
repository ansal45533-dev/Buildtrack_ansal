import type { Request, Response } from "express";
import { z } from "zod";
import type { AuthUser } from "../middleware/auth.js";
import * as materialsService from "../services/materials.service.js";
import type { CreateMaterialInput, UpdateMaterialInput } from "../schemas/material.schema.js";
import { AppError } from "../utils/AppError.js";
import { parseId } from "../utils/parseId.js";

const listQuery = z.object({
  q: z.string().trim().max(100).optional(),
  supplierId: z.coerce.number().int().positive().optional(),
});

export async function getMaterials(req: Request, res: Response): Promise<void> {
  const user = res.locals.user as AuthUser;
  const projectId = parseId(req.params.id, "project id");
  const parsed = listQuery.safeParse(req.query);
  if (!parsed.success) {
    throw new AppError(400, "VALIDATION_ERROR", "q must be text up to 100 characters and supplierId a positive integer");
  }
  const materials = await materialsService.listMaterials(user, projectId, parsed.data);
  res.status(200).json(materials);
}

export async function postMaterial(req: Request, res: Response): Promise<void> {
  const user = res.locals.user as AuthUser;
  const projectId = parseId(req.params.id, "project id");
  const material = await materialsService.createMaterial(user, projectId, req.body as CreateMaterialInput);
  res.status(201).json(material);
}

export async function putMaterial(req: Request, res: Response): Promise<void> {
  const user = res.locals.user as AuthUser;
  const id = parseId(req.params.id, "material id");
  const material = await materialsService.updateMaterial(user, id, req.body as UpdateMaterialInput);
  res.status(200).json(material);
}