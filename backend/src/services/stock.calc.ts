export type MovementType =
  | "RECEIPT"
  | "RETURN_TO_STORE"
  | "USAGE"
  | "DAMAGED"
  | "RETURN_TO_SUPPLIER";

// +1 adds to stock, -1 subtracts (SRS Table 7).
export const STOCK_SIGN: Record<MovementType, 1 | -1> = {
  RECEIPT: 1,
  RETURN_TO_STORE: 1,
  USAGE: -1,
  DAMAGED: -1,
  RETURN_TO_SUPPLIER: -1,
};

export interface LedgerEntry {
  id: number;
  type: MovementType;
  quantity: number;
  date: Date;
}

// Quantities are kept to 3 decimals so 0.1 + 0.2 style float errors never show up.
export function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

export function computeStock(
  entries: ReadonlyArray<Pick<LedgerEntry, "type" | "quantity">>
): number {
  let total = 0;
  for (const e of entries) {
    total = round3(total + STOCK_SIGN[e.type] * e.quantity);
  }
  return total;
}

export type ReorderStatus = "LOW" | "NORMAL";

// LOW when current stock is at or below the reorder level (SRS Table 7).
export function reorderStatus(currentStock: number, reorderLevel: number): ReorderStatus {
  return currentStock <= reorderLevel ? "LOW" : "NORMAL";
}

function byDateThenId(a: LedgerEntry, b: LedgerEntry): number {
  return a.date.getTime() - b.date.getTime() || a.id - b.id;
}

export interface NegativePoint {
  entry: LedgerEntry;
  balance: number;
}

// Replays the whole history in order and returns the first point where the
// running balance goes below zero, or null if it never does.
export function findFirstNegative(entries: ReadonlyArray<LedgerEntry>): NegativePoint | null {
  const sorted = [...entries].sort(byDateThenId);
  let balance = 0;
  for (const entry of sorted) {
    balance = round3(balance + STOCK_SIGN[entry.type] * entry.quantity);
    if (balance < 0) {
      return { entry, balance };
    }
  }
  return null;
}