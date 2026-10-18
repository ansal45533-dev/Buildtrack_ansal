import { prisma } from "../lib/prisma.js";
import { AppError } from "../utils/AppError.js";
import type { AuthUser } from "../middleware/auth.js";

// Admin can open any project. Everyone else only projects they are a member of.
// A missing project and a forbidden project both return 404, so nobody can
// discover which project ids exist.
export async function getAccessibleProject(user: AuthUser, projectId: number) {
  const project = await prisma.project.findFirst({
    where:
      user.role === "ADMIN"
        ? { id: projectId }
        : { id: projectId, members: { some: { userId: user.id } } },
  });
  if (!project) {
    throw new AppError(404, "PROJECT_NOT_FOUND", "Project not found");
  }
  return project;
}

// Same idea for a material: it is reachable only through a project the user can open.
export async function getAccessibleMaterial(user: AuthUser, materialId: number) {
  const material = await prisma.material.findFirst({
    where: {
      id: materialId,
      project:
        user.role === "ADMIN" ? {} : { members: { some: { userId: user.id } } },
    },
    include: { project: true },
  });
  if (!material) {
    throw new AppError(404, "MATERIAL_NOT_FOUND", "Material not found");
  }
  return material;
}

// And for a movement: reachable only through its material's project.
export async function getAccessibleMovement(user: AuthUser, movementId: number) {
  const movement = await prisma.movement.findFirst({
    where: {
      id: movementId,
      material: {
        project:
          user.role === "ADMIN" ? {} : { members: { some: { userId: user.id } } },
      },
    },
    include: { material: { include: { project: true } } },
  });
  if (!movement) {
    throw new AppError(404, "MOVEMENT_NOT_FOUND", "Movement not found");
  }
  return movement;
}