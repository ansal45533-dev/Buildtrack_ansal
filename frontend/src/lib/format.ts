const numberFormat = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 3 });

export function formatQty(value: number): string {
  return numberFormat.format(value);
}

export function formatPercent(value: number | null): string {
  return value === null ? "N/A" : `${value}%`;
}

// Dates are stored as calendar days, so we show them in UTC to avoid a one-day shift.
export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}