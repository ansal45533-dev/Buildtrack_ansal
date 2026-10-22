import { describe, expect, it } from "vitest";
import {
  STOCK_SIGN,
  computeStock,
  findFirstNegative,
  reorderStatus,
  round3,
  type LedgerEntry,
  type MovementType,
} from "../../src/services/stock.calc.js";

let nextId = 1;
function entry(type: MovementType, quantity: number, day: string): LedgerEntry {
  return { id: nextId++, type, quantity, date: new Date(`${day}T00:00:00.000Z`) };
}

describe("current stock (FR-11, SRS Table 7)", () => {
  it("adds receipts and returns to store, and subtracts usage, damage and returns to supplier", () => {
    expect(STOCK_SIGN).toEqual({
      RECEIPT: 1,
      RETURN_TO_STORE: 1,
      USAGE: -1,
      DAMAGED: -1,
      RETURN_TO_SUPPLIER: -1,
    });
  });

  it("gives 80 for the cement worked example", () => {
    const history = [
      entry("RECEIPT", 200, "2026-09-01"),
      entry("USAGE", 60, "2026-09-03"),
      entry("USAGE", 40, "2026-09-05"),
      entry("DAMAGED", 10, "2026-09-06"),
      entry("RETURN_TO_STORE", 5, "2026-09-08"),
      entry("RETURN_TO_SUPPLIER", 15, "2026-09-09"),
    ];
    expect(computeStock(history)).toBe(80);
  });

  it("is zero when there are no movements", () => {
    expect(computeStock([])).toBe(0);
  });

  it("gives the same answer for the same history in any order (NFR-03)", () => {
    const history = [
      entry("RECEIPT", 100, "2026-09-01"),
      entry("USAGE", 30, "2026-09-02"),
      entry("DAMAGED", 5, "2026-09-03"),
    ];
    expect(computeStock([...history].reverse())).toBe(computeStock(history));
    expect(computeStock(history)).toBe(65);
  });

  it("does not drift on decimal quantities", () => {
    expect(computeStock([entry("RECEIPT", 0.1, "2026-09-01"), entry("RECEIPT", 0.2, "2026-09-02")])).toBe(0.3);
  });
});

describe("round3", () => {
  it("keeps three decimals", () => {
    expect(round3(1.23449)).toBe(1.234);
    expect(round3(0.1 + 0.2)).toBe(0.3);
    expect(round3(5)).toBe(5);
  });
});

describe("reorder status (FR-13)", () => {
  it("is LOW at or below the reorder level and NORMAL above it", () => {
    expect(reorderStatus(51, 50)).toBe("NORMAL");
    expect(reorderStatus(50, 50)).toBe("LOW");
    expect(reorderStatus(45, 50)).toBe("LOW");
    expect(reorderStatus(0, 0)).toBe("LOW");
    expect(reorderStatus(0.001, 0)).toBe("NORMAL");
  });
});

describe("negative stock check over the whole history (FR-12, decision 3A)", () => {
  it("returns null when the balance never goes below zero", () => {
    const history = [entry("RECEIPT", 100, "2026-09-01"), entry("USAGE", 100, "2026-09-02")];
    expect(findFirstNegative(history)).toBeNull();
  });

  it("finds a usage dated before the first receipt", () => {
    const usage = entry("USAGE", 1, "2026-08-30");
    const bad = findFirstNegative([entry("RECEIPT", 100, "2026-09-01"), usage]);
    expect(bad?.entry).toBe(usage);
    expect(bad?.balance).toBe(-1);
  });

  it("finds a change that breaks a later day", () => {
    const bad = findFirstNegative([
      entry("RECEIPT", 20, "2026-09-01"),
      entry("USAGE", 25, "2026-09-05"),
    ]);
    expect(bad?.balance).toBe(-5);
  });

  it("orders movements on the same day by id", () => {
    const receipt = entry("RECEIPT", 10, "2026-09-01");
    const usage = entry("USAGE", 10, "2026-09-01");
    expect(findFirstNegative([usage, receipt])).toBeNull();

    const usageFirst = entry("USAGE", 5, "2026-09-02");
    const receiptSecond = entry("RECEIPT", 5, "2026-09-02");
    expect(findFirstNegative([receiptSecond, usageFirst])?.entry).toBe(usageFirst);
  });
});