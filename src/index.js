import cron from "node-cron";
import {
  daysUntilTargetDate,
  formatGroupName,
  isPastTargetDate,
} from "./countdown.js";
import { loadConfig } from "./config.js";
import { connectWhatsApp, renameGroup } from "./whatsapp.js";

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

async function main() {
  const config = loadConfig({ requireGroup: true });
  console.log(
    `Christmas countdown bot\n` +
      `  group: ${config.groupJid}\n` +
      `  target: ${config.targetDate} 00:00 ${config.timeZone}\n` +
      `  template: ${config.nameTemplate}\n`,
  );

  const sock = await connectWhatsApp(config.authDir);

  try {
    const result = await applyCountdownName(sock, config, "startup");
    if (result.past) {
      console.log("Target date already reached — final name set. Exiting.");
      process.exit(0);
    }
  } catch (err) {
    console.error("Startup rename failed:", err.message || err);
    console.error(
      "Check GROUP_JID and that this number can edit the group name.",
    );
  }

  const job = cron.schedule(
    "0 0 * * *",
    async () => {
      try {
        const result = await applyCountdownName(sock, config, "midnight");
        if (result.past) {
          console.log("Christmas reached — stopping scheduler.");
          job.stop();
          process.exit(0);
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
