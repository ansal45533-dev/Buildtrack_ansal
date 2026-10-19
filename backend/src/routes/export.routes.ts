import { Router } from "express";
import { authenticate, requireRole } from "../middleware/auth.js";
import { getExport } from "../controllers/export.controller.js";

export const exportRouter = Router();

// Export is a Supervisor capability (Admin inherits it).
exportRouter.get(
  "/projects/:id/export.csv",
  authenticate,
  requireRole("SUPERVISOR", "ADMIN"),
  getExport
);