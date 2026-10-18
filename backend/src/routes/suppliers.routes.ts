import { Router } from "express";
import { authenticate, requireRole } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { createSupplierSchema, updateSupplierSchema } from "../schemas/supplier.schema.js";
import { getSuppliers, postSupplier, putSupplier } from "../controllers/suppliers.controller.js";

export const suppliersRouter = Router();

suppliersRouter.use(authenticate);

suppliersRouter.get("/", getSuppliers);
suppliersRouter.post("/", requireRole("SUPERVISOR", "ADMIN"), validateBody(createSupplierSchema), postSupplier);
suppliersRouter.put("/:id", requireRole("SUPERVISOR", "ADMIN"), validateBody(updateSupplierSchema), putSupplier);