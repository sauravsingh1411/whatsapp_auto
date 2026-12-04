/**
 * Days remaining until the next TARGET_DAY of the month (inclusive of today = 0).
 * Example with TARGET_DAY=25:
 *   - 4th  -> 21
 *   - 25th -> 0
 *   - 26th -> days until next month's 25th
 */
export function daysUntilTargetDay(now = new Date(), targetDay = 25, timeZone = "Europe/Berlin") {
  const parts = getZonedParts(now, timeZone);
  const year = parts.year;
  const monthIndex = parts.month - 1; // 0-based
  const day = parts.day;

  let target = new Date(Date.UTC(year, monthIndex, targetDay));
  const today = new Date(Date.UTC(year, monthIndex, day));

  if (day > targetDay) {
    // roll to next month
    target = new Date(Date.UTC(year, monthIndex + 1, targetDay));
  }

  const diffMs = target.getTime() - today.getTime();
  return Math.max(0, Math.round(diffMs / 86_400_000));
}

export function formatGroupName(days, template, zeroName) {
  if (days === 0) return zeroName;
  const withCount = template.replaceAll("{{days}}", String(days));
  // "1 days to go" → "1 day to go"
  if (days === 1) {
    return withCount.replace(/\b1 days\b/i, "1 day");
  }
  return withCount;
}

function getZonedParts(date, timeZone) {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const bits = Object.fromEntries(
    fmt.formatToParts(date).map((p) => [p.type, p.value]),
  );
  return {
    year: Number(bits.year),
    month: Number(bits.month),
    day: Number(bits.day),
  };
}
