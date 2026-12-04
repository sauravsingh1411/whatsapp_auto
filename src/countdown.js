/**
 * Whole days left until TARGET_DATE at 00:00 in `timeZone`.
 *
 * Example (Asia/Kolkata / IST, Christmas 2026-12-25):
 *   Dec 4 evening  -> 20
 *   Dec 5 00:01    -> 19
 *   Dec 25 00:00   -> 0
 */
export function daysUntilTargetDate(
  now = new Date(),
  targetDate = "2026-12-25",
  timeZone = "Asia/Kolkata",
) {
  const targetMs = zonedMidnightMs(targetDate, timeZone);
  const diffMs = targetMs - now.getTime();
  if (diffMs <= 0) return 0;
  return Math.floor(diffMs / 86_400_000);
}

export function isPastTargetDate(
  now = new Date(),
  targetDate = "2026-12-25",
  timeZone = "Asia/Kolkata",
) {
  return now.getTime() >= zonedMidnightMs(targetDate, timeZone);
}

export function formatGroupName(days, template, zeroName) {
  if (days === 0) return zeroName;
  const withCount = template.replaceAll("{{days}}", String(days));
  if (days === 1) {
    return withCount.replace(/\b1 days\b/i, "1 day");
  }
  return withCount;
}

/** Midnight (00:00:00.000) of YYYY-MM-DD in the given IANA time zone, as UTC ms. */
export function zonedMidnightMs(isoDate, timeZone) {
  const [year, month, day] = isoDate.split("-").map(Number);
  if (!year || !month || !day) {
    throw new Error(`Invalid TARGET_DATE "${isoDate}" (use YYYY-MM-DD)`);
  }

  // Guess UTC midnight, then correct using the zone’s offset that day.
  let utc = Date.UTC(year, month - 1, day, 0, 0, 0);
  for (let i = 0; i < 3; i++) {
    const parts = getZonedParts(new Date(utc), timeZone);
    const asIfUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
    const offset = asIfUtc - utc;
    const desiredLocalAsUtc = Date.UTC(year, month - 1, day, 0, 0, 0);
    utc = desiredLocalAsUtc - offset;
  }
  return utc;
}

function getZonedParts(date, timeZone) {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const bits = Object.fromEntries(
    fmt.formatToParts(date).map((p) => [p.type, p.value]),
  );
  return {
    year: Number(bits.year),
    month: Number(bits.month),
    day: Number(bits.day),
    hour: Number(bits.hour),
    minute: Number(bits.minute),
    second: Number(bits.second),
  };
}
