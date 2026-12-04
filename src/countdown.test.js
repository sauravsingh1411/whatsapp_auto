import assert from "node:assert/strict";
import {
  daysUntilTargetDate,
  formatGroupName,
  zonedMidnightMs,
} from "./countdown.js";

const TZ = "Asia/Kolkata";
const XMAS = "2026-12-25";

// Dec 4 2026 ~18:51 IST (=13:21 UTC) → 20 whole days left until Xmas midnight IST
assert.equal(
  daysUntilTargetDate(new Date("2026-12-04T13:21:00Z"), XMAS, TZ),
  20,
);

// Just after midnight Dec 5 IST (Dec 4 18:31 UTC) → 19
assert.equal(
  daysUntilTargetDate(new Date("2026-12-04T18:31:00Z"), XMAS, TZ),
  19,
);

// Christmas midnight IST
assert.equal(
  daysUntilTargetDate(new Date(zonedMidnightMs(XMAS, TZ)), XMAS, TZ),
  0,
);

assert.equal(
  formatGroupName(20, "{{days}} days to go 🤩", "Merry Christmas 🤩"),
  "20 days to go 🤩",
);
assert.equal(
  formatGroupName(1, "{{days}} days to go 🤩", "Merry Christmas 🤩"),
  "1 day to go 🤩",
);
assert.equal(
  formatGroupName(0, "{{days}} days to go 🤩", "Merry Christmas 🤩"),
  "Merry Christmas 🤩",
);

console.log("countdown tests passed");
