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

function clearAuthDir(authDir) {
  try {
    if (!fs.existsSync(authDir)) return;
    for (const name of fs.readdirSync(authDir)) {
      // Keep a tiny marker so the volume mount still looks used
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
 */
export async function connectWhatsApp(authDir, { phoneNumber } = {}) {
  fs.mkdirSync(authDir, { recursive: true });
  try {
    fs.writeFileSync(path.join(authDir, ".keep"), "1");
  } catch {
    // ignore
  }

  let sock = null;
  let openedOnce = false;
  let pairingRequested = false;
  let qrPrinted = false;
  let reconnectTimer = null;
  let starting = false;
  let backoffMs = 3_000;
  let reconnectAttempt = 0;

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

  async function start() {
    if (starting) return;
    starting = true;

    try {
      await endSocket();

      const { state, saveCreds } = await useMultiFileAuthState(authDir);
      const { version } = await fetchLatestBaileysVersion();
      const phone = digitsOnly(phoneNumber);

      sock = makeWASocket({
        version,
        auth: state,
        logger,
        printQRInTerminal: false,
        // Look like normal WhatsApp Web Desktop (helps session stickiness)
        browser: Browsers.macOS("Desktop"),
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

        if (qr && !qrPrinted) {
          qrPrinted = true;
          const qrUrl =
            "https://api.qrserver.com/v1/create-qr-code/?size=400x400&data=" +
            encodeURIComponent(qr);
          console.log("========== LINK WHATSAPP ==========");
          console.log("One-time link needed (or after WhatsApp fully logs you out):");
          console.log(qrUrl);
          if (phone) {
            console.log("(Or wait for PAIRING CODE below)");
          } else {
            console.log("Tip: set PHONE_NUMBER=91XXXXXXXXXX for a pairing code.");
          }
          console.log("===================================");
        }

        if (connection === "open") {
          console.log("WhatsApp connected (session saved — auto-reconnect on normal drops).");
          openedOnce = true;
          qrPrinted = false;
          pairingRequested = false;
          backoffMs = 3_000;
          reconnectAttempt = 0;
        }

        if (connection === "close") {
          const status = new Boom(lastDisconnect?.error)?.output?.statusCode;
          const loggedOut = status === DisconnectReason.loggedOut;
          const badSession = status === DisconnectReason.badSession;
          const replaced = status === DisconnectReason.connectionReplaced;
          const label = statusLabel(status);

          if (loggedOut || badSession) {
            console.log(
              `Connection closed (${label}). WhatsApp killed this login — need one new link.`,
            );
            clearAuthDir(authDir);
            pairingRequested = false;
            qrPrinted = false;
            openedOnce = false;
            backoffMs = 5_000;
          } else if (replaced) {
            // Another WhatsApp Web / redeploy took the seat — wait longer, keep auth
            console.log(
              `Connection closed (${label}). Another linked session replaced this one. Waiting, then reconnecting with SAME login…`,
            );
            backoffMs = Math.max(backoffMs, 15_000);
          } else {
            reconnectAttempt += 1;
            console.log(
              `Connection closed (${label}). Auto-reconnect #${reconnectAttempt} in ${Math.round(backoffMs / 1000)}s (NO re-scan needed)…`,
            );
          }

          if (reconnectTimer) clearTimeout(reconnectTimer);
          const wait = loggedOut || badSession ? 5_000 : backoffMs;
          reconnectTimer = setTimeout(() => {
            starting = false;
            if (!loggedOut && !badSession) {
              backoffMs = Math.min(backoffMs * 2, 60_000);
            }
            start().catch((err) => {
              console.error("Reconnect failed:", err.message || err);
              starting = false;
            });
          }, wait);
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

  // Quiet heartbeat so you know the process is still alive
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
