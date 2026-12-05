import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
  useMultiFileAuthState,
} from "@whiskeysockets/baileys";
import { Boom } from "@hapi/boom";
import fs from "node:fs";
import path from "node:path";
import P from "pino";

// Keep Railway logs quiet — Baileys is very chatty otherwise
const logger = P({ level: process.env.LOG_LEVEL || "silent" });

function digitsOnly(value) {
  return String(value || "").replace(/\D/g, "");
}

function clearAuthDir(authDir) {
  try {
    if (!fs.existsSync(authDir)) return;
    for (const name of fs.readdirSync(authDir)) {
      fs.rmSync(path.join(authDir, name), { recursive: true, force: true });
    }
    console.log(`Cleared dead session in ${authDir}`);
  } catch (err) {
    console.error("Could not clear auth dir:", err.message || err);
  }
}

/**
 * Connect with persistent auth under authDir.
 * On WhatsApp logout (401), clears session and waits for a new link.
 */
export async function connectWhatsApp(authDir, { phoneNumber } = {}) {
  fs.mkdirSync(authDir, { recursive: true });

  let sock = null;
  let openedOnce = false;
  let pairingRequested = false;
  let qrPrinted = false;
  let reconnectTimer = null;
  let starting = false;

  async function start() {
    if (starting) return;
    starting = true;

    try {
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
        syncFullHistory: false,
      });

      sock.ev.on("creds.update", saveCreds);

      sock.ev.on("connection.update", (update) => {
        const { connection, lastDisconnect, qr } = update;

        if (qr && !qrPrinted) {
          qrPrinted = true;
          const qrUrl =
            "https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=" +
            encodeURIComponent(qr);
          console.log("========== LINK WHATSAPP AGAIN ==========");
          console.log("Session expired / logged out. Re-link once:");
          console.log(qrUrl);
          if (phone) {
            console.log("(Or wait for PAIRING CODE below)");
          } else {
            console.log("Tip: set PHONE_NUMBER=91XXXXXXXXXX for a pairing code.");
          }
          console.log("=========================================");
        }

        if (connection === "open") {
          console.log("WhatsApp connected.");
          openedOnce = true;
          qrPrinted = false;
          pairingRequested = false;
        }

        if (connection === "close") {
          const status = new Boom(lastDisconnect?.error)?.output?.statusCode;
          const loggedOut = status === DisconnectReason.loggedOut;
          console.log(
            `Connection closed (${status}). ${
              loggedOut
                ? "WhatsApp logged this device out — clearing session and waiting for re-link."
                : "Will reconnect…"
            }`,
          );

          if (loggedOut) {
            clearAuthDir(authDir);
            pairingRequested = false;
            qrPrinted = false;
            openedOnce = false;
          }

          if (reconnectTimer) clearTimeout(reconnectTimer);
          reconnectTimer = setTimeout(() => {
            starting = false;
            start().catch((err) => {
              console.error("Reconnect failed:", err.message || err);
            });
          }, loggedOut ? 2000 : 5000);
        }
      });

      if (!state.creds.registered && phone && !pairingRequested) {
        pairingRequested = true;
        setTimeout(async () => {
          try {
            const code = await sock.requestPairingCode(phone);
            console.log("========== PAIRING CODE ==========");
            console.log(`Phone: ${phone}`);
            console.log(`Code:  ${code}`);
            console.log(
              "WhatsApp → Linked devices → Link with phone number instead",
            );
            console.log("==================================");
          } catch (err) {
            console.error("Pairing code failed:", err.message || err);
            pairingRequested = false;
          }
        }, 3000);
      }
    } finally {
      starting = false;
    }
  }

  await start();

  // Wait until linked (no hard crash on logout — keep process alive)
  await new Promise((resolve) => {
    const timer = setInterval(() => {
      if (openedOnce && sock) {
        clearInterval(timer);
        resolve();
      }
    }, 500);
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

export async function assertGroupAccess(sock, groupJid) {
  const groups = await listGroups(sock);
  const match = groups.find((g) => g.id === groupJid);
  if (!match) {
    throw new Error(
      `GROUP_JID ${groupJid} not found among ${groups.length} groups. ` +
        `IDs never change — re-copy the exact id for your Christmas group. ` +
        `Set LIST_GROUPS=1 temporarily if you need to re-list.`,
    );
  }
  return match;
}
