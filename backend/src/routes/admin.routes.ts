import { Router } from "express";
import { authenticate, requireRole } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { postBackup } from "../controllers/admin.controller.js";
import { getUsers, postUser, postUserPassword, putUser } from "../controllers/users.controller.js";
import { createUserSchema, resetPasswordSchema, updateUserSchema } from "../schemas/user.schema.js";

export const adminRouter = Router();

// Every route in this router needs a valid token AND the ADMIN role.
adminRouter.use(authenticate, requireRole("ADMIN"));

adminRouter.get("/ping", (_req, res) => {
  res.json({ ok: true, area: "admin" });
});

adminRouter.post("/backup", postBackup);

adminRouter.get("/users", getUsers);
adminRouter.post("/users", validateBody(createUserSchema), postUser);
adminRouter.put("/users/:id", validateBody(updateUserSchema), putUser);
adminRouter.post("/users/:id/password", validateBody(resetPasswordSchema), postUserPassword);