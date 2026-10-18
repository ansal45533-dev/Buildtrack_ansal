import { prisma } from "../lib/prisma.js";
import type { AuthUser } from "../middleware/auth.js";
import type { CreateProjectInput, UpdateProjectInput } from "../schemas/project.schema.js";
import { getAccessibleProject } from "./access.service.js";

type StatusFilter = "ACTIVE" | "ARCHIVED" | undefined;

export async function listProjects(user: AuthUser, status: StatusFilter) {
  return prisma.project.findMany({
    where: {
      ...(user.role === "ADMIN" ? {} : { members: { some: { userId: user.id } } }),
      ...(status ? { status } : {}),
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function createProject(user: AuthUser, input: CreateProjectInput) {
  return prisma.project.create({
    data: {
      name: input.name,
      location: input.location ?? null,
      createdById: user.id,
      members: { create: [{ userId: user.id }] },
    },
  });
}

export async function updateProject(user: AuthUser, id: number, input: UpdateProjectInput) {
  await getAccessibleProject(user, id);
  return prisma.project.update({ where: { id }, data: input });
}