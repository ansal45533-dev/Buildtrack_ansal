import { Router } from "express";
import { authenticate } from "../middleware/auth.js";
import { getStock } from "../controllers/stock.controller.js";

export const stockRouter = Router();

stockRouter.get("/projects/:id/stock", authenticate, getStock);