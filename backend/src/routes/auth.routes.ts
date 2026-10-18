import { Router } from "express";
import { z } from "zod";
import { validateBody } from "../middleware/validate.js";
import { authenticate } from "../middleware/auth.js";
import { postLogin, getMe } from "../controllers/auth.controller.js";

const loginSchema = z.object({
  email: z.email().transform((v) => v.toLowerCase()),
  password: z.string().min(1).max(200),
});

export const authRouter = Router();

authRouter.post("/login", validateBody(loginSchema), postLogin);
authRouter.get("/me", authenticate, getMe);