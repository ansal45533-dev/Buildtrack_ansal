import bcrypt from "bcryptjs";
import { prisma } from "../lib/prisma.js";
import { AppError } from "../utils/AppError.js";
import type { AuthUser } from "../middleware/auth.js";
import type { CreateUserInput, UpdateUserInput } from "../schemas/user.schema.js";

const BCRYPT_COST = 10;

// The password hash is never part of any response.
const publicFields = {
  id: true,
  name: true,
  email: true,
  role: true,
  createdAt: true,
  updatedAt: true,
} as const;

function isUniqueViolation(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: unknown }).code === "P2002";
}

function emailTaken(): AppError {
  return new AppError(409, "EMAIL_TAKEN", "A user with this email already exists");
}

export async function listUsers() {
  const users = await prisma.user.findMany({
    select: { ...publicFields, _count: { select: { memberships: true } } },
    orderBy: { name: "asc" },
  });
  return users.map(({ _count, ...u }) => ({ ...u, projects_count: _count.memberships }));
}

export async function createUser(actor: AuthUser, input: CreateUserInput) {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) throw emailTaken();

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_COST);
  try {
    const created = await prisma.user.create({
      data: { name: input.name, email: input.email, passwordHash, role: input.role },
      select: publicFields,
    });
    console.info(`[audit] user ${created.id} (${created.role}) created by user ${actor.id}`);
    return created;
  } catch (err) {
    if (isUniqueViolation(err)) throw emailTaken();
    throw err;
  }
}

export async function updateUser(actor: AuthUser, id: number, input: UpdateUserInput) {
  const target = await prisma.user.findUnique({ where: { id }, select: { id: true, role: true } });
  if (!target) {
    throw new AppError(404, "USER_NOT_FOUND", "User not found");
  }

  // An administrator can only demote someone else, so at least one administrator always remains.
  if (input.role !== undefined && input.role !== target.role && id === actor.id) {
    throw new AppError(
      409,
      "CANNOT_CHANGE_OWN_ROLE",
      "You cannot change your own role. Ask another administrator."
    );
  }

  const updated = await prisma.user.update({ where: { id }, data: input, select: publicFields });
  if (input.role !== undefined && input.role !== target.role) {
    console.info(`[audit] role of user ${id} changed ${target.role} -> ${input.role} by user ${actor.id}`);
  }
  return updated;
}

export async function resetPassword(actor: AuthUser, id: number, password: string) {
  const target = await prisma.user.findUnique({ where: { id }, select: { id: true } });
  if (!target) {
    throw new AppError(404, "USER_NOT_FOUND", "User not found");
  }
  const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
  await prisma.user.update({ where: { id }, data: { passwordHash } });
  console.info(`[audit] password of user ${id} reset by user ${actor.id}`);
  return { user_id: id, password_reset: true };
}