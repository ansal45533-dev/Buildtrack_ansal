import { prisma } from "../lib/prisma.js";
import { AppError } from "../utils/AppError.js";
import type { CreateSupplierInput, UpdateSupplierInput } from "../schemas/supplier.schema.js";

export async function listSuppliers(q?: string) {
  return prisma.supplier.findMany({
    where: q ? { name: { contains: q } } : {},
    orderBy: { name: "asc" },
  });
}

export async function createSupplier(input: CreateSupplierInput) {
  return prisma.supplier.create({
    data: { name: input.name, contact: input.contact ?? null },
  });
}

export async function updateSupplier(id: number, input: UpdateSupplierInput) {
  const existing = await prisma.supplier.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError(404, "SUPPLIER_NOT_FOUND", "Supplier not found");
  }
  return prisma.supplier.update({ where: { id }, data: input });
}