import { prisma } from "../lib/prisma.js";
import { AppError } from "../utils/AppError.js";
import type { AuthUser } from "../middleware/auth.js";
import { getAccessibleProject } from "./access.service.js";

function isUniqueViolation(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: unknown }).code === "P2002";
}

function assertEditable(status: string): void {
  if (status === "ARCHIVED") {
    throw new AppError(409, "PROJECT_ARCHIVED", "Archived projects are read-only");
  }
}

export async function listMembers(user: AuthUser, projectId: number) {
  const project = await getAccessibleProject(user, projectId);

  const [rows, candidates] = await Promise.all([
    prisma.projectMember.findMany({
      where: { projectId },
      include: { user: { select: { id: true, name: true, role: true } } },
      orderBy: { user: { name: "asc" } },
    }),
    // Administrators already see every project, so they are never listed as candidates.
    prisma.user.findMany({
      where: { role: { in: ["SITE_USER", "SUPERVISOR"] }, memberships: { none: { projectId } } },
      select: { id: true, name: true, role: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return {
    project: { id: project.id, name: project.name, status: project.status },
    members: rows.map((m) => ({
      user_id: m.user.id,
      name: m.user.name,
      role: m.user.role,
      is_creator: m.user.id === project.createdById,
    })),
    candidates,
  };
}

export async function addMember(user: AuthUser, projectId: number, userId: number) {
  const project = await getAccessibleProject(user, projectId);
  assertEditable(project.status);

  const target = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, role: true },
  });
  if (!target) {
    throw new AppError(404, "USER_NOT_FOUND", "User not found");
  }
  if (target.role === "ADMIN") {
    throw new AppError(400, "ADMIN_NEEDS_NO_MEMBERSHIP", "Administrators can already open every project");
  }

  const existing = await prisma.projectMember.findUnique({
    where: { userId_projectId: { userId, projectId } },
  });
  if (existing) {
    throw new AppError(409, "ALREADY_MEMBER", "This user is already a member of the project");
  }

  try {
    await prisma.projectMember.create({ data: { userId, projectId } });
  } catch (err) {
    if (isUniqueViolation(err)) {
      throw new AppError(409, "ALREADY_MEMBER", "This user is already a member of the project");
    }
    throw err;
  }
  console.info(`[audit] user ${userId} added to project ${projectId} by user ${user.id}`);
  return { user_id: target.id, name: target.name, role: target.role };
}

export async function removeMember(user: AuthUser, projectId: number, userId: number) {
  const project = await getAccessibleProject(user, projectId);
  assertEditable(project.status);

  if (userId === project.createdById) {
    throw new AppError(409, "CANNOT_REMOVE_CREATOR", "The project creator cannot be removed");
  }
  if (userId === user.id) {
    throw new AppError(409, "CANNOT_REMOVE_SELF", "You cannot remove yourself from a project");
  }

  const existing = await prisma.projectMember.findUnique({
    where: { userId_projectId: { userId, projectId } },
  });
  if (!existing) {
    throw new AppError(404, "MEMBER_NOT_FOUND", "This user is not a member of the project");
  }

  await prisma.projectMember.delete({ where: { userId_projectId: { userId, projectId } } });
  console.info(`[audit] user ${userId} removed from project ${projectId} by user ${user.id}`);
  return { removed_user_id: userId };
}