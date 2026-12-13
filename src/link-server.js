import http from "node:http";

/**
 * Tiny page that always shows the LATEST QR / pairing code.
 * Old log links expire; this page refreshes itself.
 */
export function createLinkServer() {
  const state = {
    status: "starting",
    qrDataUrl: "",
    pairingCode: "",
    phone: "",
    updatedAt: 0,
    message: "Starting…",
  };

  const server = http.createServer((req, res) => {
    const url = new URL(req.url || "/", "http://localhost");

    if (url.pathname === "/api/status") {
      res.writeHead(200, {
        "content-type": "application/json",
        "cache-control": "no-store",
      });
      res.end(JSON.stringify(state));
      return;
    }

    if (url.pathname === "/health") {
      res.writeHead(200, { "content-type": "text/plain" });
      res.end("ok");
      return;
    }

    res.writeHead(200, {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
    });
    res.end(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Link WhatsApp</title>
  <style>
    :root { color-scheme: light; }
    body {
      margin: 0; min-height: 100vh; display: grid; place-items: center;
      font-family: ui-sans-serif, system-ui, sans-serif;
      background: #0b141a; color: #e9edef;
    }
    main {
      width: min(92vw, 420px); text-align: center;
      background: #111b21; border: 1px solid #233138; border-radius: 16px;
      padding: 28px 20px 32px;
    }
    h1 { font-size: 1.25rem; margin: 0 0 8px; }
    p { margin: 0 0 16px; color: #8696a0; line-height: 1.45; font-size: 0.95rem; }
    img {
      width: 260px; height: 260px; background: #fff; border-radius: 12px;
      object-fit: contain;
    }
    .code {
      font-size: 1.8rem; letter-spacing: 0.12em; font-weight: 700;
      color: #25d366; margin: 12px 0;
    }
    .ok { color: #25d366; }
    .wait { color: #f7c948; }
  </style>
</head>
<body>
  <main>
    <h1>Link WhatsApp</h1>
    <p id="msg">Loading…</p>
    <div id="qr-wrap"></div>
    <div id="code" class="code"></div>
  </main>
  <script>
    async function tick() {
      try {
        const r = await fetch('/api/status', { cache: 'no-store' });
        const s = await r.json();
        const msg = document.getElementById('msg');
        const wrap = document.getElementById('qr-wrap');
        const code = document.getElementById('code');
        msg.textContent = s.message || s.status;
        msg.className = s.status === 'connected' ? 'ok' : 'wait';
        if (s.status === 'connected') {
          wrap.innerHTML = '';
          code.textContent = '';
        } else if (s.qrDataUrl) {
          wrap.innerHTML = '<img alt="WhatsApp QR" src="' + s.qrDataUrl + '" />';
          code.textContent = s.pairingCode ? ('Code: ' + s.pairingCode) : '';
        } else if (s.pairingCode) {
          wrap.innerHTML = '';
          code.textContent = s.pairingCode;
        } else {
          wrap.innerHTML = '';
          code.textContent = '';
        }
      } catch (e) {
        document.getElementById('msg').textContent = 'Waiting for server…';
      }
    }
    tick();
    setInterval(tick, 2000);
  </script>
</body>
</html>`);
  });

  return {
    state,
    set(partial) {
      Object.assign(state, partial, { updatedAt: Date.now() });
    },
    listen(port = Number(process.env.PORT) || 3847) {
      return new Promise((resolve) => {
        server.listen(port, "0.0.0.0", () => {
          console.log(`Link page: http://0.0.0.0:${port}/  (open Railway public URL)`);
          resolve(port);
        });
      });
    },
  };
}
