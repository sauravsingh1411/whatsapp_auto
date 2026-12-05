# Christmas WhatsApp group countdown

Renames your WhatsApp group every night at **00:00 Indian time (Asia/Kolkata)**:

| When | Group name |
|------|------------|
| Dec 4 evening | `20 days to go 🤩` |
| After midnight IST | `19 days to go 🤩` |
| … | … |
| Christmas (25 Dec) | `Merry Christmas 🤩` |

Runs on Railway so **your PC can stay off**.

---

## What you do now (Railway)

### 1. Repo
https://github.com/sauravsingh1411/whatsapp_auto

### 2. Railway project
[railway.app](https://railway.app) → **New Project** → deploy `whatsapp_auto` from GitHub.

### 3. Volume
**Settings → Volumes** → mount at `/data` (keeps WhatsApp login).

### 4. Variables

| Name | Value |
|------|--------|
| `PHONE_NUMBER` | `91XXXXXXXXXX` (your WhatsApp number, country code, **digits only**) |
| `TARGET_DATE` | `2026-12-25` |
| `TIMEZONE` | `Asia/Kolkata` |
| `NAME_TEMPLATE` | `{{days}} days to go 🤩` |
| `ZERO_NAME` | `Merry Christmas 🤩` |
| `DONE_NAME` | `Merry Christmas 🤩` |
| `AUTH_DIR` | `/data/auth_info` |
| `GROUP_JID` | *(add after linking — see below)* |

### 5. Link WhatsApp (pairing code — not the broken ASCII QR)

Railway log QR art does **not** scan. Use a pairing code instead:

1. Set `PHONE_NUMBER` and **Redeploy**
2. Open **Deploy Logs**
3. Wait for a line like `Code:  ABCD-EFGH`
4. On your phone: **WhatsApp → Linked devices → Link a device → Link with phone number instead** → enter that code
5. Logs will print your groups with `GROUP_JID=...`
6. Paste `GROUP_JID` into Variables → **Redeploy**

You must be a **group admin**.

Fallback: logs also print a **QR image URL** (`api.qrserver.com/...`) — open that link on your phone and scan the image in WhatsApp.

### 6. Done
You should see:

```text
[startup] "20 days to go" ...
Scheduled every day at 00:00 (Asia/Kolkata) until 2026-12-25.
```

Leave Railway running; your PC can stay off.

### Keep the login stable (important)

Normal internet blips **auto-reconnect** — you do **not** scan again.

You only re-link if logs say WhatsApp **logged out** / killed the login.

To avoid that:
1. Keep volume mounted at `/data` and `AUTH_DIR=/data/auth_info`
2. On phone: **Linked devices** → remove old unused devices (keep phone + this bot only)
3. After it works, **stop redeploying** unless you change variables
4. Don’t open the same WhatsApp as WhatsApp Web on many laptops
5. Don’t manually log out this device in Linked devices

Honest limit: this uses WhatsApp’s linked-device protocol (not official Business API). WhatsApp can still force a rare logout; then link **once** again from the logs.

---

## Local test (optional)

```bash
npm install
cp .env.example .env
# set PHONE_NUMBER, then npm start, then set GROUP_JID
npm start
```
