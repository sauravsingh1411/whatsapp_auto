import assert from "node:assert/strict";
import { daysUntilTargetDay, formatGroupName } from "./countdown.js";

// Fixed instants: use UTC noon so Berlin date matches calendar day in winter
function atBerlinDate(year, month, day) {
  // Construct a UTC time that is safely midday in Europe/Berlin
  return new Date(Date.UTC(year, month - 1, day, 11, 0, 0));
}

assert.equal(daysUntilTargetDay(atBerlinDate(2026, 12, 4), 25, "Europe/Berlin"), 21);
assert.equal(daysUntilTargetDay(atBerlinDate(2026, 12, 25), 25, "Europe/Berlin"), 0);
assert.equal(daysUntilTargetDay(atBerlinDate(2026, 12, 26), 25, "Europe/Berlin"), 30); // Jan 25 2027
assert.equal(formatGroupName(21, "{{days}} days to go", "0 days to go"), "21 days to go");
assert.equal(formatGroupName(0, "{{days}} days to go", "0 days to go"), "0 days to go");
assert.equal(formatGroupName(1, "{{days}} days to go", "0 days to go"), "1 day to go");

console.log("countdown tests passed");
