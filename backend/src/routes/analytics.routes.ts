import { Router } from "express";
import { authenticate, requireRole } from "../middleware/auth.js";
import { getAnalytics } from "../controllers/analytics.controller.js";

export const analyticsRouter = Router();

// SRS Table 2: analytics is a Supervisor capability (Admin inherits it).
analyticsRouter.get(
  "/projects/:id/analytics",
  authenticate,
  requireRole("SUPERVISOR", "ADMIN"),
  getAnalytics
);