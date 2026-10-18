import { prisma } from "../lib/prisma.js";
import { AppError } from "../utils/AppError.js";
import type { AuthUser } from "../middleware/auth.js";
import type { CreateMovementInput } from "../schemas/movement.schema.js";
import { getAccessibleMaterial } from "./access.service.js";
import { buildStockView, loadLedger } from "./stock.service.js";
import { STOCK_SIGN, computeStock, findFirstNegative, type LedgerEntry } from "./stock.calc.js";

const FUTURE_TOLERANCE_MS = 24 * 60 * 60 * 1000;

export async function recordMovement(user: AuthUser, materialId: number, input: CreateMovementInput) {
  const material = await getAccessibleMaterial(user, materialId);

  if (material.project.status === "ARCHIVED") {
    throw new AppError(409, "PROJECT_ARCHIVED", "Archived projects are read-only");
  }
  if (input.unit !== undefined && input.unit !== material.unit) {
    throw new AppError(
      400,
      "UNIT_MISMATCH",
      `This material is tracked in '${material.unit}', but '${input.unit}' was given`
    );
  }
  if (input.date.getTime() > Date.now() + FUTURE_TOLERANCE_MS) {
    throw new AppError(400, "VALIDATION_ERROR", "date is too far in the future");
  }

  // Check and save inside one transaction, so a rejected request changes nothing.
  return prisma.$transaction(async (tx) => {
    const ledger = await loadLedger(tx, materialId);

    if (STOCK_SIGN[input.type] === -1) {
      const candidate: LedgerEntry = {
        id: Number.MAX_SAFE_INTEGER,
        type: input.type,
        quantity: input.quantity,
        date: input.date,
      };
      const bad = findFirstNegative([...ledger, candidate]);
      if (bad) {
        const backdated = ledger.some((e) => e.date.getTime() > input.date.getTime());
        const message = backdated
          ? `This entry would make the stock negative on ${bad.entry.date.toISOString().slice(0, 10)}`
          : `Quantity exceeds available stock (available: ${computeStock(ledger)} ${material.unit})`;
        throw new AppError(409, "INSUFFICIENT_STOCK", message);
      }
    }

    const movement = await tx.movement.create({
      data: {
        materialId,
        type: input.type,
        quantity: input.quantity,
        date: input.date,
        reference: input.reference ?? null,
        note: input.note ?? null,
        createdById: user.id,
      },
    });

    const currentStock = computeStock([...ledger, movement]);
    return { movement, stock: buildStockView(material, currentStock, movement.updatedAt) };
  });
}