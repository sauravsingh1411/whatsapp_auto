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

### 5. Link WhatsApp (use QR image — pairing code is backup)

Railway ASCII QR does **not** scan. Use the **QR image link** in logs:

1. Set `PHONE_NUMBER=91XXXXXXXXXX` and **Redeploy**
2. Open **Deploy Logs**
3. Find `BEST METHOD — open this QR image` → open that `api.qrserver.com` link
4. On phone: **WhatsApp → Linked devices → Link a device** → scan that image
5. Prefer QR. Pairing code (`ABCD-EFGH`) is only a backup — enter it within ~1 minute

If login keeps failing after a logout:
1. Add variable `FORCE_RELINK=1`
2. Redeploy once
3. Link again with the new QR
4. **Delete** `FORCE_RELINK` (or set to `0`) and redeploy so it does not wipe login every time

You must be a **group admin**.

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
