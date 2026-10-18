const DAY_MS = 24 * 60 * 60 * 1000;

export function dayStartUtc(day: string): Date {
  return new Date(`${day}T00:00:00.000Z`);
}

// Both ends are whole days and "to" is inclusive, so we use "< start of the next day".
export function dateFilter(from?: string, to?: string) {
  if (!from && !to) return undefined;
  return {
    ...(from ? { gte: dayStartUtc(from) } : {}),
    ...(to ? { lt: new Date(dayStartUtc(to).getTime() + DAY_MS) } : {}),
  };
}

// Number of days in the range, counting both the first and the last day.
export function inclusiveDays(from: string, to: string): number {
  return Math.round((dayStartUtc(to).getTime() - dayStartUtc(from).getTime()) / DAY_MS) + 1;
}