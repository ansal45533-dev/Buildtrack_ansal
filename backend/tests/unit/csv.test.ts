import { describe, expect, it } from "vitest";
import { csvCell, toCsv } from "../../src/utils/csv.js";

describe("csvCell", () => {
  it("writes plain values as they are", () => {
    expect(csvCell("Cement")).toBe("Cement");
    expect(csvCell(42)).toBe("42");
    expect(csvCell(-5)).toBe("-5");
    expect(csvCell(0)).toBe("0");
    expect(csvCell(null)).toBe("");
    expect(csvCell(undefined)).toBe("");
    expect(csvCell(new Date("2026-09-01T00:00:00.000Z"))).toBe("2026-09-01T00:00:00.000Z");
  });

  it("quotes cells that contain commas, quotes or line breaks", () => {
    expect(csvCell("a,b")).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell("line1\nline2")).toBe('"line1\nline2"');
  });

  it("neutralises spreadsheet formulas (CSV injection)", () => {
    expect(csvCell("=1+1")).toBe("'=1+1");
    expect(csvCell("+49 123")).toBe("'+49 123");
    expect(csvCell("-5")).toBe("'-5");
    expect(csvCell("@home")).toBe("'@home");
    expect(csvCell("=cmd|' /C calc'!A0")).toBe("'=cmd|' /C calc'!A0");
  });

  it("neutralises and quotes a cell that is both a formula and contains a comma", () => {
    expect(csvCell('=1+1,"x"')).toBe('"\'=1+1,""x"""');
  });
});

describe("toCsv", () => {
  it("builds a header row and data rows separated by CRLF", () => {
    expect(toCsv(["a", "b"], [[1, "x"], [2, null]])).toBe("a,b\r\n1,x\r\n2,\r\n");
  });
});