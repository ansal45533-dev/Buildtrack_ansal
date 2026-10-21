import { Router } from "express";
import { authenticate } from "../middleware/auth.js";
import { getMaterial } from "../controllers/materialDetail.controller.js";

export const materialDetailRouter = Router();

// Any logged-in role may open a material; project access is checked in the service.
materialDetailRouter.get("/materials/:id", authenticate, getMaterial);