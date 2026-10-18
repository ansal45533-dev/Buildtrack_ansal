import { Router } from "express";
import { authenticate, requireRole } from "../middleware/auth.js";

export const adminRouter = Router();

// Every route in this router needs a valid token AND the ADMIN role.
adminRouter.use(authenticate, requireRole("ADMIN"));

// Temporary route so we can test role protection (TC-11).
// It will be replaced by the real backup endpoint in Phase 8.
adminRouter.get("/ping", (_req, res) => {
  res.json({ ok: true, area: "admin" });
});