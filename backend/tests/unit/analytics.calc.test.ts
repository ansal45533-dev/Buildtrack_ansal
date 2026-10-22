import { describe, expect, it } from "vitest";
import { consumptionRatePerDay, round2, wastePercentage } from "../../src/services/analytics.calc.js";

describe("waste percentage (FR-16, SRS Table 7)", () => {
  it("is waste / (consumption + waste) x 100", () => {
    expect(wastePercentage(80, 20)).toBe(20); // SRS TC-09
    expect(wastePercentage(100, 10)).toBe(9.09);
    expect(wastePercentage(30, 5)).toBe(14.29);
    expect(wastePercentage(0, 10)).toBe(100);
  });

  it("is 0 when there is usage but no waste", () => {
    expect(wastePercentage(180, 0)).toBe(0);
  });

  it("is null (shown as N/A) when nothing was used or damaged", () => {
    expect(wastePercentage(0, 0)).toBeNull();
  });
});

describe("consumption rate (FR-15)", () => {
  it("is usage divided by the days in the range", () => {
    expect(consumptionRatePerDay(100, 9)).toBe(11.11);
    expect(consumptionRatePerDay(100, 15)).toBe(6.67);
    expect(consumptionRatePerDay(0, 5)).toBe(0);
  });

  it("is null when there is no usable range", () => {
    expect(consumptionRatePerDay(100, null)).toBeNull();
    expect(consumptionRatePerDay(100, 0)).toBeNull();
  });
});

describe("round2", () => {
  it("keeps two decimals", () => {
    expect(round2(14.2857)).toBe(14.29);
    expect(round2(3)).toBe(3);
  });
});