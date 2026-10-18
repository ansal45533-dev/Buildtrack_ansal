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