import { prisma } from "../lib/prisma.js";
import type { AuthUser } from "../middleware/auth.js";
import { getAccessibleMaterial } from "./access.service.js";
import { buildStockView, loadLedger } from "./stock.service.js";
import { computeStock } from "./stock.calc.js";

export async function getMaterialDetail(user: AuthUser, materialId: number) {
  // Same access rule as everywhere: reachable only through a project the user can open.
  const material = await getAccessibleMaterial(user, materialId);

  const [ledger, supplier, latest] = await Promise.all([
    loadLedger(prisma, materialId),
    material.supplierId === null
      ? Promise.resolve(null)
      : prisma.supplier.findUnique({
          where: { id: material.supplierId },
          select: { id: true, name: true },
        }),
    prisma.movement.aggregate({ where: { materialId }, _max: { updatedAt: true } }),
  ]);

  const lastUpdated = latest._max.updatedAt ?? material.updatedAt;

  return {
    material: {
      id: material.id,
      projectId: material.projectId,
      name: material.name,
      unit: material.unit,
      reorderLevel: material.reorderLevel,
      supplierId: material.supplierId,
      supplier,
    },
    project: {
      id: material.project.id,
      name: material.project.name,
      status: material.project.status,
    },
    // Stock is always calculated from the movement history (NFR-05).
    stock: buildStockView(material, computeStock(ledger), lastUpdated),
  };
}