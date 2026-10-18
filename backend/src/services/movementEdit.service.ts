import { prisma } from "../lib/prisma.js";
import { AppError } from "../utils/AppError.js";
import type { AuthUser } from "../middleware/auth.js";
import type { UpdateMovementInput } from "../schemas/movement.schema.js";
import { assertNotTooFarInFuture } from "../utils/dateRules.js";
import { getAccessibleMovement } from "./access.service.js";
import { buildStockView, loadLedger } from "./stock.service.js";
import { computeStock, findFirstNegative, type LedgerEntry } from "./stock.calc.js";

function assertProjectEditable(status: string): void {
  if (status === "ARCHIVED") {
    throw new AppError(409, "PROJECT_ARCHIVED", "Archived projects are read-only");
  }
}

function negativeHistoryError(at: Date): AppError {
  return new AppError(
    409,
    "INSUFFICIENT_STOCK",
    `This change would make the stock negative on ${at.toISOString().slice(0, 10)}`
  );
}

export async function updateMovement(user: AuthUser, id: number, input: UpdateMovementInput) {
  const existing = await getAccessibleMovement(user, id);
  const material = existing.material;
  assertProjectEditable(material.project.status);
  if (input.date) assertNotTooFarInFuture(input.date);

  return prisma.$transaction(async (tx) => {
    const ledger = await loadLedger(tx, material.id);

    // Replay the WHOLE history with the change applied (decision 3A).
    const next: LedgerEntry[] = ledger.map((e) =>
      e.id === id
        ? {
            ...e,
            type: input.type ?? e.type,
            quantity: input.quantity ?? e.quantity,
            date: input.date ?? e.date,
          }
        : e
    );
    const bad = findFirstNegative(next);
    if (bad) throw negativeHistoryError(bad.entry.date);

    const updated = await tx.movement.update({
      where: { id },
      data: {
        ...(input.type !== undefined ? { type: input.type } : {}),
        ...(input.quantity !== undefined ? { quantity: input.quantity } : {}),
        ...(input.date !== undefined ? { date: input.date } : {}),
        ...(input.reference !== undefined ? { reference: input.reference } : {}),
        ...(input.note !== undefined ? { note: input.note } : {}),
        updatedById: user.id,
      },
    });

    return {
      movement: updated,
      stock: buildStockView(material, computeStock(next), updated.updatedAt),
    };
  });
}

export async function deleteMovement(user: AuthUser, id: number) {
  const existing = await getAccessibleMovement(user, id);
  const material = existing.material;
  assertProjectEditable(material.project.status);

  const result = await prisma.$transaction(async (tx) => {
    const ledger = await loadLedger(tx, material.id);
    const next = ledger.filter((e) => e.id !== id);

    const bad = findFirstNegative(next);
    if (bad) throw negativeHistoryError(bad.entry.date);

    await tx.movement.delete({ where: { id } });

    return {
      deleted_id: id,
      stock: buildStockView(material, computeStock(next), new Date()),
    };
  });

  // Minimal audit trail (a real audit table is a future enhancement).
  console.info(
    `[audit] movement ${id} (${existing.type} ${existing.quantity} ${material.unit}, material ${material.id}) deleted by user ${user.id}`
  );
  return result;
}