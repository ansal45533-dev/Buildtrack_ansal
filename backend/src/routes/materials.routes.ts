import { Router } from "express";
import { authenticate, requireRole } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { createMaterialSchema, updateMaterialSchema } from "../schemas/material.schema.js";
import { getMaterials, postMaterial, putMaterial } from "../controllers/materials.controller.js";

// This router is mounted at the API root because it serves two path shapes:
//   /projects/:id/materials   and   /materials/:id
// So authenticate is applied per route, not with router.use(), otherwise
// unknown URLs would answer 401 instead of 404.
export const materialsRouter = Router();

materialsRouter.get("/projects/:id/materials", authenticate, getMaterials);
materialsRouter.post(
  "/projects/:id/materials",
  authenticate,
  requireRole("SUPERVISOR", "ADMIN"),
  validateBody(createMaterialSchema),
  postMaterial
);
materialsRouter.put(
  "/materials/:id",
  authenticate,
  requireRole("SUPERVISOR", "ADMIN"),
  validateBody(updateMaterialSchema),
  putMaterial
);