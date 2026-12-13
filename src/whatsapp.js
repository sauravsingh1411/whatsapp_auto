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

const logger = P({ level: process.env.LOG_LEVEL || "silent" });

function digitsOnly(value) {
  return String(value || "").replace(/\D/g, "");
}

function formatPairingCode(code) {
  const raw = String(code || "")
    .replace(/[^A-Za-z0-9]/g, "")
    .toUpperCase();
  if (raw.length === 8) return `${raw.slice(0, 4)}-${raw.slice(4)}`;
  return String(code || "");
}

function clearAuthDir(authDir) {
  try {
    if (!fs.existsSync(authDir)) return;
    for (const name of fs.readdirSync(authDir)) {
      if (name === ".keep") continue;
      fs.rmSync(path.join(authDir, name), { recursive: true, force: true });
    }
    console.log(`Cleared dead session in ${authDir}`);
  } catch (err) {
    console.error("Could not clear auth dir:", err.message || err);
  }
}

function statusLabel(status) {
  const map = {
    [DisconnectReason.loggedOut]: "loggedOut",
    [DisconnectReason.connectionClosed]: "connectionClosed",
    [DisconnectReason.connectionLost]: "connectionLost",
    [DisconnectReason.connectionReplaced]: "connectionReplaced",
    [DisconnectReason.timedOut]: "timedOut",
    [DisconnectReason.restartRequired]: "restartRequired",
    [DisconnectReason.multideviceMismatch]: "multideviceMismatch",
    [DisconnectReason.badSession]: "badSession",
  };
  return map[status] || String(status);
}

/**
 * Connect once and keep the session alive.
 * Normal drops auto-reconnect with the SAME login (no QR).
 * Only a full WhatsApp logout needs a new QR/pairing.
 *
 * Critical for pairing: do NOT reconnect while the user is typing the code.
 */
export async function connectWhatsApp(authDir, { phoneNumber } = {}) {
  fs.mkdirSync(authDir, { recursive: true });
  try {
    fs.writeFileSync(path.join(authDir, ".keep"), "1");
  } catch {
    // ignore
  }

  // Optional: set FORCE_RELINK=1 once on Railway to wipe a broken session
  if (String(process.env.FORCE_RELINK || "").trim() === "1") {
    console.log("FORCE_RELINK=1 — wiping auth so you can link fresh.");
    clearAuthDir(authDir);
  }

  let sock = null;
  let openedOnce = false;
  let pairingRequested = false;
  let qrPrinted = false;
  let reconnectTimer = null;
  let starting = false;
  let backoffMs = 3_000;
  let reconnectAttempt = 0;
  let waitingForLinkUntil = 0; // pause reconnects while user links
  let lastQr = null;

  async function endSocket() {
    try {
      sock?.ev?.removeAllListeners?.();
      sock?.ws?.close?.();
      sock?.end?.(undefined);
    } catch {
      // ignore
    }
    sock = null;
  }

  async function requestPairing(phone) {
    if (!sock || !phone || pairingRequested) return;
    pairingRequested = true;
    try {
      // Give the socket a moment after QR appears
      await new Promise((r) => setTimeout(r, 1500));
      if (!sock) return;
      const code = await sock.requestPairingCode(phone);
      const pretty = formatPairingCode(code);
      waitingForLinkUntil = Date.now() + 3 * 60 * 1000; // hold 3 minutes
      console.log("========== PAIRING CODE ==========");
      console.log(`Phone: ${phone}`);
      console.log(`Code:  ${pretty}`);
      console.log("Enter EXACTLY this code (with the dash if shown).");
      console.log("Steps on phone:");
      console.log("  1) WhatsApp → Linked devices");
      console.log("  2) Link a device");
      console.log("  3) Link with phone number instead");
      console.log("  4) Type the code within ~1 minute");
      console.log("Bot will NOT reconnect for 3 minutes so this code stays valid.");
      console.log("==================================");
      if (lastQr) {
        const qrUrl =
          "https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=" +
          encodeURIComponent(lastQr);
        console.log("If code fails, open this QR image on another phone/laptop and scan it:");
        console.log(qrUrl);
      }
    } catch (err) {
      console.error("Pairing code failed:", err.message || err);
      pairingRequested = false;
      console.log(
        "Use the QR image link above instead (more reliable than pairing code).",
      );
    }
  }

  async function start() {
    if (starting) return;
    starting = true;

    try {
      await endSocket();

      const { state, saveCreds } = await useMultiFileAuthState(authDir);
      const { version } = await fetchLatestBaileysVersion();
      const phone = digitsOnly(phoneNumber);

      // Fresh link attempt flags each new unregistered socket
      if (!state.creds.registered) {
        pairingRequested = false;
        qrPrinted = false;
      }

      sock = makeWASocket({
        version,
        auth: state,
        logger,
        printQRInTerminal: false,
        // Ubuntu/Chrome is more reliable for pairing than macOS Desktop
        browser: Browsers.ubuntu("Chrome"),
        markOnlineOnConnect: false,
        syncFullHistory: false,
        generateHighQualityLinkPreview: false,
        keepAliveIntervalMs: 25_000,
        connectTimeoutMs: 60_000,
        defaultQueryTimeoutMs: 60_000,
        retryRequestDelayMs: 500,
      });

      sock.ev.on("creds.update", saveCreds);

      sock.ev.on("connection.update", (update) => {
        const { connection, lastDisconnect, qr } = update;

        if (qr) {
          lastQr = qr;
          waitingForLinkUntil = Date.now() + 3 * 60 * 1000;
          if (!qrPrinted) {
            qrPrinted = true;
            const qrUrl =
              "https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=" +
              encodeURIComponent(qr);
            console.log("========== LINK WHATSAPP ==========");
            console.log("BEST METHOD — open this QR image and scan it:");
            console.log(qrUrl);
            console.log(
              "On phone: WhatsApp → Linked devices → Link a device → scan the image.",
            );
            if (phone) {
              console.log("Also requesting a pairing code as backup…");
            } else {
              console.log(
                "Tip: set PHONE_NUMBER=91XXXXXXXXXX for a pairing-code backup.",
              );
            }
            console.log("===================================");
          }
          if (phone && !state.creds.registered) {
            requestPairing(phone);
          }
        }

        if (connection === "open") {
          console.log(
            "WhatsApp connected (session saved — auto-reconnect on normal drops).",
          );
          openedOnce = true;
          qrPrinted = false;
          pairingRequested = false;
          waitingForLinkUntil = 0;
          backoffMs = 3_000;
          reconnectAttempt = 0;
        }

        if (connection === "close") {
          const status = new Boom(lastDisconnect?.error)?.output?.statusCode;
          const loggedOut = status === DisconnectReason.loggedOut;
          const badSession = status === DisconnectReason.badSession;
          const replaced = status === DisconnectReason.connectionReplaced;
          const label = statusLabel(status);
          const holdMs = waitingForLinkUntil - Date.now();

          if (loggedOut || badSession) {
            console.log(
              `Connection closed (${label}). WhatsApp killed this login — need one new link.`,
            );
            clearAuthDir(authDir);
            pairingRequested = false;
            qrPrinted = false;
            openedOnce = false;
            waitingForLinkUntil = 0;
            backoffMs = 5_000;
          } else if (replaced) {
            console.log(
              `Connection closed (${label}). Another linked session replaced this one. Waiting, then reconnecting with SAME login…`,
            );
            backoffMs = Math.max(backoffMs, 15_000);
          } else if (!openedOnce && holdMs > 0) {
            // User is mid-link — do NOT kill the pairing code with a fast restart
            console.log(
              `Connection closed (${label}) while waiting for you to link. Holding ${Math.ceil(holdMs / 1000)}s so your code/QR stays usable…`,
            );
          } else {
            reconnectAttempt += 1;
            console.log(
              `Connection closed (${label}). Auto-reconnect #${reconnectAttempt} in ${Math.round(backoffMs / 1000)}s (NO re-scan needed)…`,
            );
          }

          if (reconnectTimer) clearTimeout(reconnectTimer);
          let wait = loggedOut || badSession ? 5_000 : backoffMs;
          if (!openedOnce && holdMs > 0 && !loggedOut && !badSession) {
            wait = Math.max(holdMs, 5_000);
          }
          reconnectTimer = setTimeout(() => {
            starting = false;
            if (!loggedOut && !badSession && openedOnce) {
              backoffMs = Math.min(backoffMs * 2, 60_000);
            }
            start().catch((err) => {
              console.error("Reconnect failed:", err.message || err);
              starting = false;
            });
          }, wait);
        }
      });
    } catch (err) {
      console.error("Start failed:", err.message || err);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      reconnectTimer = setTimeout(() => {
        starting = false;
        start().catch(() => {
          starting = false;
        });
      }, backoffMs);
      backoffMs = Math.min(backoffMs * 2, 60_000);
    } finally {
      starting = false;
    }
  }

  await start();

  await new Promise((resolve) => {
    const timer = setInterval(() => {
      if (openedOnce && sock) {
        clearInterval(timer);
        resolve();
      }
    }, 500);
  });

  setInterval(() => {
    console.log(
      `Heartbeat: WhatsApp ${openedOnce && sock ? "session alive" : "waiting to link"}`,
    );
  }, 6 * 60 * 60 * 1000);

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
