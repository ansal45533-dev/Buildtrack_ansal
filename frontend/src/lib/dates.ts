// Today as YYYY-MM-DD in the user's own time zone (what they mean by "today").
export function todayLocal(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

// Movement dates are calendar days stored in UTC, so the first 10 characters are the day.
export function isoDay(iso: string): string {
  return iso.slice(0, 10);
}