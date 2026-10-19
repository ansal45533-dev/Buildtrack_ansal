import { Router } from "express";
import { healthRouter } from "./health.routes.js";
import { authRouter } from "./auth.routes.js";
import { adminRouter } from "./admin.routes.js";
import { projectsRouter } from "./projects.routes.js";
import { suppliersRouter } from "./suppliers.routes.js";
import { materialsRouter } from "./materials.routes.js";
import { movementsRouter } from "./movements.routes.js";
import { movementEditRouter } from "./movementEdit.routes.js";
import { stockRouter } from "./stock.routes.js";
import { analyticsRouter } from "./analytics.routes.js";
import { dashboardRouter } from "./dashboard.routes.js";
import { exportRouter } from "./export.routes.js";

export const apiRouter = Router();

apiRouter.use("/health", healthRouter);
apiRouter.use("/auth", authRouter);
apiRouter.use("/admin", adminRouter);
apiRouter.use("/projects", projectsRouter);
apiRouter.use("/suppliers", suppliersRouter);
apiRouter.use(materialsRouter);
apiRouter.use(movementsRouter);
apiRouter.use(movementEditRouter);
apiRouter.use(stockRouter);
apiRouter.use(analyticsRouter);
apiRouter.use(dashboardRouter);
apiRouter.use(exportRouter);