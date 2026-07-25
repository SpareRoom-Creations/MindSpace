// Timezone-safe helpers for date-only ("YYYY-MM-DD") values.
// `new Date("YYYY-MM-DD")` parses as UTC midnight, which shifts a calendar
// day in non-UTC timezones — always go through these instead.

export function isDateOnly(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s);
}

/** Parse a date-only string as a LOCAL calendar date; datetimes parse normally. */
export function parseLocalDate(s: string): Date {
  if (isDateOnly(s)) {
    const [y, m, d] = s.split("-").map(Number);
    return new Date(y, m - 1, d);
  }
  return new Date(s);
}

/** Format a Date as a local date-only string, no UTC conversion. */
export function formatDateOnly(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Advance an ISO date/datetime string by one recurrence period. */
export function computeNextOccurrence(dateStr: string | null, recurrence: string): string | null {
  const dateOnly = !dateStr || isDateOnly(dateStr);
  const base = dateStr ? parseLocalDate(dateStr) : new Date();
  const d = isNaN(base.getTime()) ? new Date() : base;
  const next = new Date(d);
  switch (recurrence) {
    case "daily":       next.setDate(d.getDate() + 1); break;
    case "weekly":      next.setDate(d.getDate() + 7); break;
    case "fortnightly": next.setDate(d.getDate() + 14); break;
    case "monthly":     next.setMonth(d.getMonth() + 1); break;
    case "yearly":      next.setFullYear(d.getFullYear() + 1); break;
    default: return dateStr;
  }
  return dateOnly ? formatDateOnly(next) : next.toISOString();
}
