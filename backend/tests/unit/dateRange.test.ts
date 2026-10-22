import { describe, expect, it } from "vitest";
import { dateFilter, inclusiveDays } from "../../src/utils/dateRange.js";

describe("inclusiveDays", () => {
  it("counts both the first and the last day", () => {
    expect(inclusiveDays("2026-09-01", "2026-09-09")).toBe(9);
    expect(inclusiveDays("2026-09-05", "2026-09-05")).toBe(1);
    expect(inclusiveDays("2026-08-30", "2026-09-02")).toBe(4);
  });
});

describe("dateFilter", () => {
  it("is undefined without dates", () => {
    expect(dateFilter(undefined, undefined)).toBeUndefined();
  });

  it("includes the whole last day", () => {
    expect(dateFilter("2026-09-01", "2026-09-09")).toEqual({
      gte: new Date("2026-09-01T00:00:00.000Z"),
      lt: new Date("2026-09-10T00:00:00.000Z"),
    });
  });

  it("works with only one end", () => {
    expect(dateFilter("2026-09-01", undefined)).toEqual({ gte: new Date("2026-09-01T00:00:00.000Z") });
    expect(dateFilter(undefined, "2026-09-09")).toEqual({ lt: new Date("2026-09-10T00:00:00.000Z") });
  });
});