import { loadConfig } from "./config.js";
import { connectWhatsApp, listGroups } from "./whatsapp.js";

async function main() {
  const config = loadConfig({ requireGroup: false });
  const sock = await connectWhatsApp(config.authDir, {
    phoneNumber: config.phoneNumber,
  });
  const groups = await listGroups(sock);

  if (groups.length === 0) {
    console.log("No groups found on this account.");
  } else {
    console.log("\nYour groups:\n");
    const sorted = [...groups].sort((a, b) =>
      String(a.subject).localeCompare(String(b.subject)),
    );
    for (const g of sorted) {
      console.log(`- ${g.subject}`);
      console.log(`  GROUP_JID=${g.id}  (${g.size} members)\n`);
    }
    console.log("Copy the GROUP_JID for your countdown group into .env");
  }

  // keep process alive briefly then exit so QR session is saved
  setTimeout(() => process.exit(0), 1500);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
