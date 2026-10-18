import type { PrismaClient } from "../generated/prisma/client.js";
import { reorderStatus, type LedgerEntry } from "./stock.calc.js";

// Works with both the normal Prisma client and a transaction client.
export type Db = Pick<PrismaClient, "movement">;

export async function loadLedger(db: Db, materialId: number): Promise<LedgerEntry[]> {
  return db.movement.findMany({
    where: { materialId },
    select: { id: true, type: true, quantity: true, date: true },
    orderBy: [{ date: "asc" }, { id: "asc" }],
  });
}

// Response shape follows SRS section 6.3.
export function buildStockView(
  material: { id: number; name: string; unit: string; reorderLevel: number },
  currentStock: number,
  lastUpdated: Date
) {
  return {
    material_id: material.id,
    name: material.name,
    unit: material.unit,
    current_stock: currentStock,
    reorder_level: material.reorderLevel,
    reorder_status: reorderStatus(currentStock, material.reorderLevel),
    last_updated: lastUpdated.toISOString(),
  };
}