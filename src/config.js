import "dotenv/config";

function required(name) {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(
      `Missing ${name}. Copy .env.example to .env and fill it in (run npm run list-groups first).`,
    );
  }
  return value;
}

export function loadConfig({ requireGroup = true } = {}) {
  const targetDay = Number(process.env.TARGET_DAY ?? "25");
  if (!Number.isInteger(targetDay) || targetDay < 1 || targetDay > 31) {
    throw new Error("TARGET_DAY must be an integer from 1 to 31");
  }

  return {
    groupJid: requireGroup ? required("GROUP_JID") : process.env.GROUP_JID?.trim() || "",
    targetDay,
    timeZone: process.env.TIMEZONE?.trim() || "Europe/Berlin",
    nameTemplate: process.env.NAME_TEMPLATE?.trim() || "{{days}} days to go",
    zeroName: process.env.ZERO_NAME?.trim() || "0 days to go",
    authDir: process.env.AUTH_DIR?.trim() || "auth_info",
  };
}
