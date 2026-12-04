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
| `GROUP_JID` | *(leave empty for now — fill in after QR)* |

### 5. Link WhatsApp (one-time QR)
1. Open **Deployments → Logs** (latest build stays **Online** even without `GROUP_JID`)  
2. A QR code appears in the logs — on your phone: **WhatsApp → Linked devices → Link a device** → scan it  
3. Logs will print your groups like:
   ```text
   - My Christmas Group
     GROUP_JID=120363...@g.us
   ```
4. Paste that value into the `GROUP_JID` variable and **Redeploy**

You must be a **group admin** (can edit the group name).

If status is still **CRASHED**, click **Logs** on the failed deploy and read the error; then hit **Restart** after the new GitHub deploy finishes.

### 6. Leave it
After a successful deploy with `GROUP_JID` set you should see:

```text
[startup] "20 days to go" ...
Scheduled every day at 00:00 (Asia/Kolkata) until 2026-12-25.
```

Your PC can stay off. Railway keeps the bot online until Christmas; then it sets **Merry Christmas**.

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
