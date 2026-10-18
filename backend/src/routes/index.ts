import { Router } from "express";
import { healthRouter } from "./health.routes.js";
import { authRouter } from "./auth.routes.js";
import { adminRouter } from "./admin.routes.js";
import { projectsRouter } from "./projects.routes.js";
import { suppliersRouter } from "./suppliers.routes.js";

export const apiRouter = Router();

apiRouter.use("/health", healthRouter);
apiRouter.use("/auth", authRouter);
apiRouter.use("/admin", adminRouter);
apiRouter.use("/projects", projectsRouter);
apiRouter.use("/suppliers", suppliersRouter);