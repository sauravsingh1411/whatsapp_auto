import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
  useMultiFileAuthState,
} from "@whiskeysockets/baileys";
import { Boom } from "@hapi/boom";
import fs from "node:fs";
import qrcode from "qrcode-terminal";
import P from "pino";

const logger = P({ level: process.env.LOG_LEVEL || "warn" });

/**
 * Connect with persistent auth under authDir.
 * Returns a thin proxy that always points at the current socket after reconnects.
 */
export async function connectWhatsApp(authDir) {
  fs.mkdirSync(authDir, { recursive: true });

  let sock = null;
  let openedOnce = false;

  async function start() {
    const { state, saveCreds } = await useMultiFileAuthState(authDir);
    const { version } = await fetchLatestBaileysVersion();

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
        console.log("\nScan this QR with WhatsApp → Linked devices:\n");
        qrcode.generate(qr, { small: true });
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
              ? "Logged out — delete auth_info/ and scan again."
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
            "Timed out waiting for WhatsApp connection (10 min). Scan the QR code.",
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
  const groups = await sock.groupFetchAllParticipating();
  return Object.values(groups).map((g) => ({
    id: g.id,
    subject: g.subject,
    size: g.participants?.length ?? 0,
  }));
}

export async function renameGroup(sock, groupJid, subject) {
  await sock.groupUpdateSubject(groupJid, subject);
}
