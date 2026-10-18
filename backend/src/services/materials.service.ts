import { prisma } from "../lib/prisma.js";
import { AppError } from "../utils/AppError.js";
import type { AuthUser } from "../middleware/auth.js";
import type { CreateMaterialInput, UpdateMaterialInput } from "../schemas/material.schema.js";
import { getAccessibleProject, getAccessibleMaterial } from "./access.service.js";

export interface MaterialFilters {
  q?: string | undefined;
  supplierId?: number | undefined;
}

const withSupplier = { supplier: { select: { id: true, name: true } } };

function duplicateError(): AppError {
  return new AppError(409, "DUPLICATE_MATERIAL", "A material with this name already exists in the project");
}

function isUniqueViolation(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { code?: unknown }).code === "P2002";
}

function assertProjectActive(status: string): void {
  if (status === "ARCHIVED") {
    throw new AppError(409, "PROJECT_ARCHIVED", "Archived projects are read-only");
  }
}

async function assertSupplierExists(supplierId: number | null | undefined): Promise<void> {
  if (supplierId === null || supplierId === undefined) return;
  const supplier = await prisma.supplier.findUnique({ where: { id: supplierId } });
  if (!supplier) {
    throw new AppError(404, "SUPPLIER_NOT_FOUND", "Supplier not found");
  }
}

async function assertNameFree(projectId: number, name: string, exceptId?: number): Promise<void> {
  const clash = await prisma.material.findFirst({
    where: { projectId, name, ...(exceptId ? { NOT: { id: exceptId } } : {}) },
  });
  if (clash) throw duplicateError();
}

export async function listMaterials(user: AuthUser, projectId: number, filters: MaterialFilters) {
  await getAccessibleProject(user, projectId);
  return prisma.material.findMany({
    where: {
      projectId,
      ...(filters.q ? { name: { contains: filters.q } } : {}),
      ...(filters.supplierId ? { supplierId: filters.supplierId } : {}),
    },
    include: withSupplier,
    orderBy: { name: "asc" },
  });
}

export async function createMaterial(user: AuthUser, projectId: number, input: CreateMaterialInput) {
  const project = await getAccessibleProject(user, projectId);
  assertProjectActive(project.status);
  await assertSupplierExists(input.supplierId);
  await assertNameFree(projectId, input.name);
  try {
    return await prisma.material.create({
      data: {
        projectId,
        name: input.name,
        unit: input.unit,
        reorderLevel: input.reorderLevel,
        supplierId: input.supplierId ?? null,
      },
      include: withSupplier,
    });
  } catch (err) {
    if (isUniqueViolation(err)) throw duplicateError();
    throw err;
  }
}

export async function updateMaterial(user: AuthUser, id: number, input: UpdateMaterialInput) {
  const material = await getAccessibleMaterial(user, id);
  assertProjectActive(material.project.status);

  if (input.supplierId !== undefined) {
    await assertSupplierExists(input.supplierId);
  }
  if (input.name !== undefined && input.name !== material.name) {
    await assertNameFree(material.projectId, input.name, id);
  }
  if (input.unit !== undefined && input.unit !== material.unit) {
    const movementCount = await prisma.movement.count({ where: { materialId: id } });
    if (movementCount > 0) {
      throw new AppError(409, "UNIT_LOCKED", "Unit cannot be changed after movements exist");
    }
  }

  try {
    return await prisma.material.update({ where: { id }, data: input, include: withSupplier });
  } catch (err) {
    if (isUniqueViolation(err)) throw duplicateError();
    throw err;
  }
}