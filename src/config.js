import "dotenv/config";

function required(name) {
  const value = clean(process.env[name]);
  if (!value) {
    throw new Error(
      `Missing ${name}. Set it in Railway Variables (service → Variables).`,
    );
  }
  return value;
}

/** Trim, strip wrapping quotes, remove zero-width/weird spaces. */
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
  // allow pasting with or without @g.us
  if (/^\d+$/.test(v)) return `${v}@g.us`;
  return v;
}

export function loadConfig({ requireGroup = true } = {}) {
  const targetDate = clean(process.env.TARGET_DATE) || "2026-12-25";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
    throw new Error("TARGET_DATE must be YYYY-MM-DD (e.g. 2026-12-25)");
  }

  const groupJid = cleanJid(
    requireGroup ? required("GROUP_JID") : process.env.GROUP_JID,
  );

  return {
    groupJid,
    phoneNumber: clean(process.env.PHONE_NUMBER || process.env.WHATSAPP_PHONE).replace(
      /\D/g,
      "",
    ),
    targetDate,
    timeZone: clean(process.env.TIMEZONE) || "Asia/Kolkata",
    nameTemplate: clean(process.env.NAME_TEMPLATE) || "{{days}} days to go 🤩",
    zeroName: clean(process.env.ZERO_NAME) || "Merry Christmas 🤩",
    doneName: clean(process.env.DONE_NAME) || "Merry Christmas 🤩",
    authDir: clean(process.env.AUTH_DIR) || "auth_info",
  };
}
