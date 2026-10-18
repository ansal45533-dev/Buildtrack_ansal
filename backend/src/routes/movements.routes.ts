import { Router } from "express";
import { authenticate } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { createMovementSchema } from "../schemas/movement.schema.js";
import { postMovement, getMovements } from "../controllers/movements.controller.js";

// Mounted at the API root (paths start with /materials/:id/...).
export const movementsRouter = Router();

// Any logged-in role may record and view movements; project access is checked in the service.
movementsRouter.get("/materials/:id/movements", authenticate, getMovements);
movementsRouter.post(
  "/materials/:id/movements",
  authenticate,
  validateBody(createMovementSchema),
  postMovement
);