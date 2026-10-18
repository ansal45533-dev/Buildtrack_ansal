import { Router } from "express";
import { authenticate, requireRole } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { updateMovementSchema } from "../schemas/movement.schema.js";
import { putMovement, removeMovement } from "../controllers/movementEdit.controller.js";

// Mounted at the API root. Only Supervisor and Admin may correct or delete.
export const movementEditRouter = Router();

movementEditRouter.put(
  "/movements/:id",
  authenticate,
  requireRole("SUPERVISOR", "ADMIN"),
  validateBody(updateMovementSchema),
  putMovement
);
movementEditRouter.delete(
  "/movements/:id",
  authenticate,
  requireRole("SUPERVISOR", "ADMIN"),
  removeMovement
);