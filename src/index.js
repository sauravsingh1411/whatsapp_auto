import cron from "node-cron";
import fs from "node:fs";
import {
  daysUntilTargetDate,
  formatGroupName,
  isPastTargetDate,
} from "./countdown.js";
import { loadConfig } from "./config.js";
import { createLinkServer } from "./link-server.js";
import {
  assertGroupAccess,
  connectWhatsApp,
  listGroups,
  renameGroup,
} from "./whatsapp.js";

async function applyCountdownName(sock, config, reason) {
  const now = new Date();
  const past = isPastTargetDate(now, config.targetDate, config.timeZone);
  const days = daysUntilTargetDate(now, config.targetDate, config.timeZone);
  const name = past
    ? config.doneName
    : formatGroupName(days, config.nameTemplate, config.zeroName);

  console.log(`[${reason}] Renaming to: ${name}`);
  await renameGroup(sock, config.groupJid, name);
  console.log(`[${reason}] Rename OK`);
  return { past, days, name };
}

async function setupMode(sock, config) {
  console.log("========== SETUP MODE ==========");
  console.log("GROUP_JID is missing. Group IDs do NOT change.");
  console.log("On Railway → whatsapp_auto → Variables, add:");
  console.log("  GROUP_JID=120363410363086893@g.us");
  console.log("(use YOUR Christmas group id, then Redeploy)");
  console.log("================================");

  if (!config.listGroups) {
    console.log(
      "Not listing all groups (avoids Railway log limits). Set LIST_GROUPS=1 only if you need the list.",
    );
    return;
  }

  try {
    await new Promise((r) => setTimeout(r, 5000));
    const groups = await listGroups(sock);
    console.log(`Group count: ${groups.length} (showing up to 20)`);
    const sorted = [...groups]
      .sort((a, b) => String(a.subject).localeCompare(String(b.subject)))
      .slice(0, 20);
    for (const g of sorted) {
      console.log(`- ${g.subject} | ${g.id}`);
    }
  } catch (err) {
    console.error("List groups failed:", err.message || err);
  }
}

async function runCountdown(sock, config) {
  console.log("========== COUNTDOWN MODE ==========");
  console.log(`Using GROUP_JID from ${config.groupJidSource}: ${config.groupJid}`);
  console.log(`Target ${config.targetDate} @ 00:00 ${config.timeZone}`);
  console.log(`Template: ${config.nameTemplate}`);

  await new Promise((r) => setTimeout(r, 5000));

  try {
    const g = await assertGroupAccess(sock, config.groupJid);
    console.log(`Matched WhatsApp group: ${g.subject}`);
  } catch (err) {
    console.error(String(err.message || err));
    console.log(
      "Fix: paste the exact GROUP_JID from your Christmas group into Variables and Redeploy.",
    );
    return;
  }

  try {
    const result = await applyCountdownName(sock, config, "startup");
    if (result.past) {
      console.log("Christmas reached — done.");
      return;
    }
  } catch (err) {
    console.error("Rename failed:", err.message || err);
    console.error("Your WhatsApp account must be ADMIN of that group.");
    return;
  }

  const job = cron.schedule(
    "0 0 * * *",
    async () => {
      try {
        const result = await applyCountdownName(sock, config, "midnight");
        if (result.past) job.stop();
      } catch (err) {
        console.error("Midnight rename failed:", err.message || err);
      }
    },
    { timezone: config.timeZone },
  );

  console.log(`Midnight job armed (${config.timeZone}).`);
}

async function main() {
  const config = loadConfig();
  fs.mkdirSync(config.authDir, { recursive: true });

  console.log(`Auth: ${config.authDir}`);
  console.log(`TZ: ${config.timeZone} | Target: ${config.targetDate}`);
  console.log(
    config.groupJid
      ? `GROUP_JID OK (${config.groupJidSource})`
      : "GROUP_JID MISSING",
  );
  console.log(
    "If QR fails: WhatsApp → Linked devices → remove old devices (max 4). Use Baileys 7.2.1+.",
  );

  const linkUi = createLinkServer();
  await linkUi.listen(Number(process.env.PORT) || 3847);

  const sock = await connectWhatsApp(
    config.authDir,
    { phoneNumber: config.phoneNumber },
    linkUi,
  );

  if (!config.groupJid) {
    await setupMode(sock, config);
    return;
  }

  await runCountdown(sock, config);
}

main().catch((err) => {
  console.error("Fatal:", err);
  setTimeout(() => process.exit(1), 2000);
});
