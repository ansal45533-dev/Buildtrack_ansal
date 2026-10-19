import { Router } from "express";
import { authenticate } from "../middleware/auth.js";
import { getProjectDashboard } from "../controllers/dashboard.controller.js";

export const dashboardRouter = Router();

// All roles may open the dashboard; project access is checked in the service.
dashboardRouter.get("/projects/:id/dashboard", authenticate, getProjectDashboard);