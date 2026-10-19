import { Router } from "express";
import { authenticate, requireRole } from "../middleware/auth.js";
import { postBackup } from "../controllers/admin.controller.js";

export const adminRouter = Router();

// Every route in this router needs a valid token AND the ADMIN role.
adminRouter.use(authenticate, requireRole("ADMIN"));

adminRouter.get("/ping", (_req, res) => {
  res.json({ ok: true, area: "admin" });
});

adminRouter.post("/backup", postBackup);