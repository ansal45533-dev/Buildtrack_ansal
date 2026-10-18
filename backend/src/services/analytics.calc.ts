export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

// SRS Table 7: waste_qty / (consumption_qty + waste_qty) x 100.
// Returns null (shown as "N/A") when the denominator is zero.
export function wastePercentage(consumption: number, waste: number): number | null {
  const denominator = consumption + waste;
  if (denominator <= 0) return null;
  return round2((waste / denominator) * 100);
}

// Historical average per day. Not a forecast.
export function consumptionRatePerDay(consumption: number, days: number | null): number | null {
  if (days === null || days <= 0) return null;
  return round2(consumption / days);
}