import "dotenv/config";

function required(name) {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(
      `Missing ${name}. Set it in Railway Variables (or .env). Run list-groups once to get GROUP_JID.`,
    );
  }
  return value;
}

export function loadConfig({ requireGroup = true } = {}) {
  const targetDate = process.env.TARGET_DATE?.trim() || "2026-12-25";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
    throw new Error("TARGET_DATE must be YYYY-MM-DD (e.g. 2026-12-25)");
  }

  return {
    groupJid: requireGroup
      ? required("GROUP_JID")
      : process.env.GROUP_JID?.trim() || "",
    // Digits only with country code, e.g. 919876543210 (India)
    phoneNumber: (
      process.env.PHONE_NUMBER ||
      process.env.WHATSAPP_PHONE ||
      ""
    ).replace(/\D/g, ""),
    targetDate,
    timeZone: process.env.TIMEZONE?.trim() || "Asia/Kolkata",
    nameTemplate:
      process.env.NAME_TEMPLATE?.trim() || "{{days}} days to go 🤩",
    zeroName: process.env.ZERO_NAME?.trim() || "Merry Christmas 🤩",
    doneName: process.env.DONE_NAME?.trim() || "Merry Christmas 🤩",
    authDir: process.env.AUTH_DIR?.trim() || "auth_info",
  };
}
