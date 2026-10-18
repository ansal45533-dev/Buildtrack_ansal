import { Router } from "express";
import { authenticate, requireRole } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import { createProjectSchema, updateProjectSchema } from "../schemas/project.schema.js";
import { getProjects, postProject, putProject } from "../controllers/projects.controller.js";

export const projectsRouter = Router();

projectsRouter.use(authenticate);

projectsRouter.get("/", getProjects);
projectsRouter.post("/", requireRole("SUPERVISOR", "ADMIN"), validateBody(createProjectSchema), postProject);
projectsRouter.put("/:id", requireRole("SUPERVISOR", "ADMIN"), validateBody(updateProjectSchema), putProject);