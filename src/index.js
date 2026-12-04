import cron from "node-cron";
import fs from "node:fs";
import {
  daysUntilTargetDate,
  formatGroupName,
  isPastTargetDate,
} from "./countdown.js";
import { loadConfig } from "./config.js";
import { connectWhatsApp, listGroups, renameGroup } from "./whatsapp.js";

async function applyCountdownName(sock, config, reason) {
  const now = new Date();
  const past = isPastTargetDate(now, config.targetDate, config.timeZone);
  const days = daysUntilTargetDate(now, config.targetDate, config.timeZone);
  const name = past
    ? config.doneName
    : formatGroupName(days, config.nameTemplate, config.zeroName);

  console.log(
    `[${reason}] "${name}" (${past ? "Christmas reached" : `${days} day(s) left until ${config.targetDate}`})`,
  );
  await renameGroup(sock, config.groupJid, name);
  console.log(`[${reason}] Done.`);
  return { past, days, name };
}

async function setupMode(sock) {
  console.log(
    "\n========== SETUP MODE ==========\n" +
      "GROUP_JID is not set yet.\n" +
      "1) Scan the QR above in WhatsApp → Linked devices (if shown)\n" +
      "2) Copy GROUP_JID from the list below into Railway Variables\n" +
      "3) Redeploy\n" +
      "================================\n",
  );

  const printGroups = async () => {
    try {
      const groups = await listGroups(sock);
      if (!groups.length) {
        console.log(
          "No groups found yet — WhatsApp is linked, waiting for group sync…",
        );
        return;
      }
      console.log(`\nYour groups (${groups.length}):\n`);
      const sorted = [...groups].sort((a, b) =>
        String(a.subject).localeCompare(String(b.subject)),
      );
      for (const g of sorted) {
        console.log(`- ${g.subject}`);
        console.log(`  GROUP_JID=${g.id}\n`);
      }
      console.log(
        "Copy the GROUP_JID for your Christmas group into Railway Variables, then Redeploy.\n",
      );
    } catch (err) {
      console.error("Could not list groups yet:", err.message || err);
    }
  };

  // Baileys often needs a moment after link before groups are available
  setTimeout(printGroups, 3000);
  setInterval(printGroups, 60_000);
  console.log("Waiting for GROUP_JID… (process stays running)");
}

async function runCountdown(sock, config) {
  console.log(
    `Christmas countdown bot\n` +
      `  group: ${config.groupJid}\n` +
      `  target: ${config.targetDate} 00:00 ${config.timeZone}\n` +
      `  template: ${config.nameTemplate}\n`,
  );

  try {
    const result = await applyCountdownName(sock, config, "startup");
    if (result.past) {
      console.log("Target date already reached — final name set. Idling.");
      return;
    }
  } catch (err) {
    console.error("Startup rename failed:", err.message || err);
    console.error(
      "Check GROUP_JID and that this number can edit the group name.",
    );
    // Stay alive so you can fix variables without a crash loop
  }

  const job = cron.schedule(
    "0 0 * * *",
    async () => {
      try {
        const result = await applyCountdownName(sock, config, "midnight");
        if (result.past) {
          console.log("Christmas reached — final name set.");
          job.stop();
        }
      } catch (err) {
        console.error("Midnight rename failed:", err.message || err);
      }
    },
    { timezone: config.timeZone },
  );

  console.log(
    `Scheduled every day at 00:00 (${config.timeZone}) until ${config.targetDate}.`,
  );

  process.on("SIGINT", () => {
    job.stop();
    process.exit(0);
  });
  process.on("SIGTERM", () => {
    job.stop();
    process.exit(0);
  });
}

async function main() {
  const config = loadConfig({ requireGroup: false });
  fs.mkdirSync(config.authDir, { recursive: true });

  console.log(`Auth dir: ${config.authDir}`);
  console.log(`Timezone: ${config.timeZone}`);
  console.log(`Target:   ${config.targetDate}`);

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
  // Delay exit so logs flush; still prefer staying up if possible
  setTimeout(() => process.exit(1), 2000);
});
