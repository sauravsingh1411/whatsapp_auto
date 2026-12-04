# Christmas WhatsApp group countdown

Renames your WhatsApp group every night at **00:00 Indian time (Asia/Kolkata)**:

| When | Group name |
|------|------------|
| Dec 4 evening | `20 days to go` |
| After tonight’s midnight | `19 days to go` |
| … | … |
| Christmas (25 Dec) | `Merry Christmas` |

Runs in the cloud so **your PC can stay off**. You only need a browser once to scan a QR code.

---

## What you do now (Railway — ~10 minutes)

### 1. Open the repo
https://github.com/sauravsingh1411/whatsapp_auto

### 2. Create a Railway project
1. Go to [railway.app](https://railway.app) → sign in with GitHub  
2. **New Project** → **Deploy from GitHub repo** → pick `whatsapp_auto`  
3. Wait for the first deploy (it will crash until variables are set — that’s OK)

### 3. Add a volume (keeps the WhatsApp login)
1. In the service → **Settings** → **Volumes** (or **Data**)  
2. Add a volume mounted at `/data`  
3. This stores `auth_info` so you don’t rescan QR after restarts

### 4. Set variables
Service → **Variables**:

| Name | Value |
|------|--------|
| `TARGET_DATE` | `2026-12-25` |
| `TIMEZONE` | `Asia/Kolkata` |
| `NAME_TEMPLATE` | `{{days}} days to go` |
| `ZERO_NAME` | `Merry Christmas` |
| `DONE_NAME` | `Merry Christmas` |
| `AUTH_DIR` | `/data/auth_info` |
| `GROUP_JID` | *(leave empty for now — fill in step 6)* |

### 5. Link WhatsApp (one-time QR)
1. Temporarily change the start command to list groups:  
   **Settings → Deploy → Custom start command:** `node src/list-groups.js`  
   (or add a second one-off service with that command)  
2. Open **Deployments → Logs**  
3. A QR code appears — on your phone: **WhatsApp → ⋮ / Settings → Linked devices → Link a device** → scan it  
4. Logs will print your groups like:
   ```text
   - My Christmas Group
     GROUP_JID=120363...@g.us
   ```
5. Copy that id into the `GROUP_JID` variable  
6. Set start command back to `npm start` (or clear custom command) and **Redeploy**

You must be a **group admin** (can edit the group name).

### 6. Leave it
After a successful deploy you should see in logs:

```text
[startup] "20 days to go" ...
Scheduled every day at 00:00 (Asia/Kolkata) until 2026-12-25.
```

Your PC can stay off. Railway keeps the bot online until Christmas; then it sets **Merry Christmas** and exits.

---

## Local test (optional)

```bash
npm install
cp .env.example .env
# set GROUP_JID after: npm run list-groups
npm start
```

## Notes

- Uses [Baileys](https://github.com/WhiskeySockets/Baileys) (unofficial WhatsApp Web). Link a device; don’t run heavy spam bots on the same account.  
- Alternatives to Railway with a persistent disk: [Render](https://render.com) background worker, [Fly.io](https://fly.io) + volume, any cheap VPS (`npm start` under systemd).
