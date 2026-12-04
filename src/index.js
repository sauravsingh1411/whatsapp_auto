import cron from "node-cron";
import fs from "node:fs";
import {
  daysUntilTargetDate,
  formatGroupName,
  isPastTargetDate,
} from "./countdown.js";
import { loadConfig } from "./config.js";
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

  console.log(
    `[${reason}] Renaming to "${name}" (${past ? "Christmas reached" : `${days} day(s) left`})`,
  );
  await renameGroup(sock, config.groupJid, name);
  console.log(`[${reason}] Rename OK.`);
  return { past, days, name };
}

async function setupMode(sock) {
  console.log(
    "========== SETUP MODE ==========\n" +
      "GROUP_JID is empty in Railway Variables.\n" +
      "Add GROUP_JID=...@g.us on the whatsapp_auto service, then Redeploy.\n" +
      "================================",
  );

  let printed = false;
  const printGroups = async () => {
    try {
      const groups = await listGroups(sock);
      if (!groups.length) {
        console.log("Waiting for groups to sync…");
        return;
      }
      if (printed) return; // print full list once to avoid Railway log rate limits
      printed = true;
      console.log(`Your groups (${groups.length}):`);
      const sorted = [...groups].sort((a, b) =>
        String(a.subject).localeCompare(String(b.subject)),
      );
      for (const g of sorted) {
        console.log(`- ${g.subject}`);
        console.log(`  GROUP_JID=${g.id}`);
      }
    } catch (err) {
      console.error("Could not list groups yet:", err.message || err);
    }
  };

  setTimeout(printGroups, 5000);
  setInterval(printGroups, 5 * 60 * 1000);
}

async function runCountdown(sock, config) {
  console.log("========== COUNTDOWN MODE ==========");
  console.log(`GROUP_JID: ${config.groupJid}`);
  console.log(`Target:    ${config.targetDate} 00:00 ${config.timeZone}`);
  console.log(`Template:  ${config.nameTemplate}`);
  console.log("====================================");

  // Give Baileys a moment to sync groups after connect
  await new Promise((r) => setTimeout(r, 5000));

  try {
    const g = await assertGroupAccess(sock, config.groupJid);
    console.log(`Found group: "${g.subject}"`);
  } catch (err) {
    console.error(err.message || err);
    return;
  }

  try {
    const result = await applyCountdownName(sock, config, "startup");
    if (result.past) {
      console.log("Christmas already reached — final name set.");
      return;
    }
  } catch (err) {
    console.error("Startup rename failed:", err.message || err);
    console.error(
      "You must be a group ADMIN (permission to edit group info/name).",
    );
  }

  const job = cron.schedule(
    "0 0 * * *",
    async () => {
      try {
        const result = await applyCountdownName(sock, config, "midnight");
        if (result.past) {
          console.log("Christmas reached — stopping midnight job.");
          job.stop();
        }
      } catch (err) {
        console.error("Midnight rename failed:", err.message || err);
      }
    },
    { timezone: config.timeZone },
  );

  console.log(`Scheduled: every day at 00:00 (${config.timeZone}).`);
}

async function main() {
  const config = loadConfig({ requireGroup: false });
  fs.mkdirSync(config.authDir, { recursive: true });

  console.log(`Auth dir: ${config.authDir}`);
  console.log(`Timezone: ${config.timeZone}`);
  console.log(`Target:   ${config.targetDate}`);
  console.log(
    `GROUP_JID env: ${config.groupJid ? config.groupJid : "(NOT SET)"}`,
  );

  const sock = await connectWhatsApp(config.authDir, {
    phoneNumber: config.phoneNumber,
  });

  if (!config.groupJid) {
    await setupMode(sock);
    return;
  }

  await runCountdown(sock, config);
}

main().catch((err) => {
  console.error("Fatal:", err);
  setTimeout(() => process.exit(1), 2000);
});
