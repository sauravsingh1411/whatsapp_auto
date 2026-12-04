import cron from "node-cron";
import { loadConfig } from "./config.js";
import { daysUntilTargetDay, formatGroupName } from "./countdown.js";
import { connectWhatsApp, renameGroup } from "./whatsapp.js";

async function applyCountdownName(sock, config, reason) {
  const days = daysUntilTargetDay(new Date(), config.targetDay, config.timeZone);
  const name = formatGroupName(days, config.nameTemplate, config.zeroName);

  console.log(`[${reason}] Setting group name to: "${name}" (${days} day(s) until day ${config.targetDay})`);
  await renameGroup(sock, config.groupJid, name);
  console.log(`[${reason}] Done.`);
}

async function main() {
  const config = loadConfig({ requireGroup: true });
  console.log(
    `Relay countdown bot\n` +
      `  group: ${config.groupJid}\n` +
      `  target day: ${config.targetDay}\n` +
      `  timezone: ${config.timeZone}\n` +
      `  template: ${config.nameTemplate}\n`,
  );

  const sock = await connectWhatsApp(config.authDir);

  // Update immediately so you don't wait until midnight
  try {
    await applyCountdownName(sock, config, "startup");
  } catch (err) {
    console.error("Startup rename failed:", err.message || err);
    console.error(
      "Check GROUP_JID (npm run list-groups) and that this number can edit the group name.",
    );
  }

  // Every day at 00:00 in the configured timezone
  const job = cron.schedule(
    "0 0 * * *",
    async () => {
      try {
        await applyCountdownName(sock, config, "midnight");
      } catch (err) {
        console.error("Midnight rename failed:", err.message || err);
      }
    },
    { timezone: config.timeZone },
  );

  console.log(
    `Scheduled: every day at 00:00 (${config.timeZone}). Keep this process running.`,
  );

  const shutdown = () => {
    job.stop();
    console.log("Stopped.");
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
