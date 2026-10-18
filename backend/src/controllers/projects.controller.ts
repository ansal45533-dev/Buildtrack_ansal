import type { Request, Response } from "express";
import { z } from "zod";
import type { AuthUser } from "../middleware/auth.js";
import * as projectsService from "../services/projects.service.js";
import type { CreateProjectInput, UpdateProjectInput } from "../schemas/project.schema.js";
import { AppError } from "../utils/AppError.js";
import { parseId } from "../utils/parseId.js";

const statusQuery = z.enum(["ACTIVE", "ARCHIVED"]).optional();

export async function getProjects(req: Request, res: Response): Promise<void> {
  const user = res.locals.user as AuthUser;
  const parsed = statusQuery.safeParse(req.query.status);
  if (!parsed.success) {
    throw new AppError(400, "VALIDATION_ERROR", "status must be ACTIVE or ARCHIVED");
  }
  const projects = await projectsService.listProjects(user, parsed.data);
  res.status(200).json(projects);
}

export async function postProject(req: Request, res: Response): Promise<void> {
  const user = res.locals.user as AuthUser;
  const project = await projectsService.createProject(user, req.body as CreateProjectInput);
  res.status(201).json(project);
}

export async function putProject(req: Request, res: Response): Promise<void> {
  const user = res.locals.user as AuthUser;
  const id = parseId(req.params.id, "project id");
  const project = await projectsService.updateProject(user, id, req.body as UpdateProjectInput);
  res.status(200).json(project);
}