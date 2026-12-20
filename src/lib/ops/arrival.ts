/** Arrival-link expiry: 23:59 on the day after check-out, in the property's timezone. */
export function arrivalExpiry(checkoutDate: string, timeZone: string): Date {
  const [y, m, d] = checkoutDate.split("-").map(Number);
  const local = Date.UTC(y, m - 1, d + 1, 23, 59, 0);
  // Offset of the zone at that instant (two passes handle DST edges well enough for a day-level expiry).
  let utc = local - offsetMs(new Date(local), timeZone);
  utc = local - offsetMs(new Date(utc), timeZone);
  return new Date(utc);
}

function offsetMs(at: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(at);
  const n = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(n("year"), n("month") - 1, n("day"), n("hour"), n("minute"), n("second"));
  return asUtc - Math.floor(at.getTime() / 1000) * 1000;
}

export function isValidDate(s: unknown): s is string {
  return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));
}
