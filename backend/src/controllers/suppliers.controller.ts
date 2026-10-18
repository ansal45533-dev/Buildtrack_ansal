import type { Request, Response } from "express";
import { z } from "zod";
import * as suppliersService from "../services/suppliers.service.js";
import type { CreateSupplierInput, UpdateSupplierInput } from "../schemas/supplier.schema.js";
import { AppError } from "../utils/AppError.js";
import { parseId } from "../utils/parseId.js";

const searchQuery = z.string().trim().max(100).optional();

export async function getSuppliers(req: Request, res: Response): Promise<void> {
  const parsed = searchQuery.safeParse(req.query.q);
  if (!parsed.success) {
    throw new AppError(400, "VALIDATION_ERROR", "q must be a text value up to 100 characters");
  }
  const suppliers = await suppliersService.listSuppliers(parsed.data || undefined);
  res.status(200).json(suppliers);
}

export async function postSupplier(req: Request, res: Response): Promise<void> {
  const supplier = await suppliersService.createSupplier(req.body as CreateSupplierInput);
  res.status(201).json(supplier);
}

export async function putSupplier(req: Request, res: Response): Promise<void> {
  const id = parseId(req.params.id, "supplier id");
  const supplier = await suppliersService.updateSupplier(id, req.body as UpdateSupplierInput);
  res.status(200).json(supplier);
}