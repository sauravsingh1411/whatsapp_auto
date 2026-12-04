import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
  useMultiFileAuthState,
} from "@whiskeysockets/baileys";
import { Boom } from "@hapi/boom";
import fs from "node:fs";
import P from "pino";

const logger = P({ level: process.env.LOG_LEVEL || "warn" });

function digitsOnly(value) {
  return String(value || "").replace(/\D/g, "");
}

/**
 * Connect with persistent auth under authDir.
 * Prefer PHONE_NUMBER pairing code (works in Railway logs).
 * Falls back to a scannable QR *image link* (ASCII QR breaks in web logs).
 */
export async function connectWhatsApp(authDir, { phoneNumber } = {}) {
  fs.mkdirSync(authDir, { recursive: true });

  let sock = null;
  let openedOnce = false;
  let pairingRequested = false;

  async function start() {
    const { state, saveCreds } = await useMultiFileAuthState(authDir);
    const { version } = await fetchLatestBaileysVersion();
    const phone = digitsOnly(phoneNumber);

    sock = makeWASocket({
      version,
      auth: state,
      logger,
      printQRInTerminal: false,
      browser: Browsers.ubuntu("Relay Countdown"),
      markOnlineOnConnect: false,
    });

    sock.ev.on("creds.update", saveCreds);

    sock.ev.on("connection.update", (update) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        const qrUrl =
          "https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=" +
          encodeURIComponent(qr);
        console.log("\n========== LINK WHATSAPP ==========");
        console.log("Railway log QR images are hard to scan.");
        console.log("Open this link on your phone and scan it in WhatsApp:");
        console.log(qrUrl);
        console.log(
          "WhatsApp → Linked devices → Link a device → scan the image",
        );
        if (!phone) {
          console.log(
            "\nBetter: set Railway variable PHONE_NUMBER=91XXXXXXXXXX",
            "\n(your number with country code, digits only), redeploy,",
            "\nthen use the pairing code from logs instead.",
          );
        }
        console.log("===================================\n");
      }

      if (connection === "open") {
        console.log("WhatsApp connected.");
        openedOnce = true;
      }

      if (connection === "close") {
        const status = new Boom(lastDisconnect?.error)?.output?.statusCode;
        const loggedOut = status === DisconnectReason.loggedOut;
        console.log(
          `Connection closed (status ${status}). ${
            loggedOut
              ? "Logged out — clear the /data volume auth and link again."
              : "Reconnecting…"
          }`,
        );
        if (loggedOut) {
          process.exit(1);
        }
        setTimeout(() => {
          start().catch((err) => {
            console.error("Reconnect failed:", err);
            process.exit(1);
          });
        }, 2000);
      }
    });

    // Pairing code (recommended on Railway)
    if (!state.creds.registered && phone && !pairingRequested) {
      pairingRequested = true;
      setTimeout(async () => {
        try {
          const code = await sock.requestPairingCode(phone);
          console.log("\n========== PAIRING CODE ==========");
          console.log(`Phone: ${phone}`);
          console.log(`Code:  ${code}`);
          console.log(
            "On your phone: WhatsApp → Linked devices → Link a device",
          );
          console.log('→ "Link with phone number instead" → enter this code');
          console.log("==================================\n");
        } catch (err) {
          console.error("Could not request pairing code:", err.message || err);
          console.log("Use the QR image link printed above instead.");
        }
      }, 3000);
    } else if (!state.creds.registered && !phone) {
      console.log(
        "\nTip: set PHONE_NUMBER=91XXXXXXXXXX in Railway Variables for an easy pairing code.\n",
      );
    }
  }

  await start();

  await new Promise((resolve, reject) => {
    const started = Date.now();
    const timer = setInterval(() => {
      if (openedOnce && sock) {
        clearInterval(timer);
        resolve();
      } else if (Date.now() - started > 10 * 60 * 1000) {
        clearInterval(timer);
        reject(
          new Error(
            "Timed out waiting for WhatsApp (10 min). Use the pairing code or QR image link in the logs.",
          ),
        );
      }
    }, 200);
  });

  return new Proxy(
    {},
    {
      get(_t, prop) {
        const value = sock?.[prop];
        return typeof value === "function" ? value.bind(sock) : value;
      },
    },
  );
}

export async function listGroups(sock) {
  const raw = await sock.groupFetchAllParticipating();
  const list = Object.values(raw || {}).filter(Boolean);
  return list
    .map((g) => ({
      id: g.id || g.jid || "",
      subject: g.subject || g.name || "(unnamed group)",
      size: Array.isArray(g.participants) ? g.participants.length : 0,
    }))
    .filter((g) => g.id);
}

export async function renameGroup(sock, groupJid, subject) {
  await sock.groupUpdateSubject(groupJid, subject);
}
