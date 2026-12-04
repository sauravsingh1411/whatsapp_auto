import "dotenv/config";
import fs from "node:fs";

/** Trim, strip wrapping quotes, remove zero-width characters. */
function clean(value) {
  if (value == null) return "";
  return String(value)
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .trim()
    .replace(/^['"]|['"]$/g, "")
    .trim();
}

function cleanJid(value) {
  const v = clean(value);
  if (!v) return "";
  if (/^\d+$/.test(v)) return `${v}@g.us`;
  return v;
}

function readGroupJidFromFile(authDir) {
  const candidates = [
    "/data/GROUP_JID",
    "/data/group_jid.txt",
    `${authDir}/GROUP_JID`,
  ];
  for (const path of candidates) {
    try {
      if (fs.existsSync(path)) {
        const v = cleanJid(fs.readFileSync(path, "utf8").split("\n")[0]);
        if (v) return v;
      }
    } catch {
      // ignore
    }
  }
  return "";
}

export function loadConfig() {
  const targetDate = clean(process.env.TARGET_DATE) || "2026-12-25";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
    throw new Error("TARGET_DATE must be YYYY-MM-DD (e.g. 2026-12-25)");
  }

  const authDir = clean(process.env.AUTH_DIR) || "auth_info";

  // Railway sometimes uses different names — accept aliases
  const fromEnv = cleanJid(
    process.env.GROUP_JID ||
      process.env.WA_GROUP_JID ||
      process.env.GROUP_ID ||
      process.env.WHATSAPP_GROUP_JID,
  );
  const fromFile = readGroupJidFromFile(authDir);
  const groupJid = fromEnv || fromFile;

  return {
    groupJid,
    groupJidSource: fromEnv ? "env" : fromFile ? "file" : "none",
    phoneNumber: clean(
      process.env.PHONE_NUMBER || process.env.WHATSAPP_PHONE || "",
    ).replace(/\D/g, ""),
    targetDate,
    timeZone: clean(process.env.TIMEZONE) || "Asia/Kolkata",
    nameTemplate: clean(process.env.NAME_TEMPLATE) || "{{days}} days to go 🤩",
    zeroName: clean(process.env.ZERO_NAME) || "Merry Christmas 🤩",
    doneName: clean(process.env.DONE_NAME) || "Merry Christmas 🤩",
    authDir,
    listGroups: clean(process.env.LIST_GROUPS) === "1",
  };
}
