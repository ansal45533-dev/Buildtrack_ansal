export type CsvValue = string | number | Date | null | undefined;

// Cells starting with these characters can be run as formulas by spreadsheet apps.
const FORMULA_START = /^[=+\-@\t\r]/;

export function csvCell(value: CsvValue): string {
  if (value === null || value === undefined) return "";
  // Numbers come from our own calculations, never from user text.
  if (typeof value === "number") return String(value);

  let text = value instanceof Date ? value.toISOString() : value;
  if (FORMULA_START.test(text)) {
    text = `'${text}`;
  }
  if (/[",\r\n]/.test(text)) {
    text = `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function toCsv(headers: string[], rows: CsvValue[][]): string {
  const lines = [headers, ...rows].map((row) => row.map(csvCell).join(","));
  return lines.join("\r\n") + "\r\n";
}