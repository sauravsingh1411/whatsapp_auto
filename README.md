# WhatsApp group countdown rename

Keeps a WhatsApp group title updated every night at **00:00** (Europe/Berlin by default):

- On the 4th → `21 days to go` (because `25 − 4`)
- On the 25th → `0 days to go`
- After the 25th → counts down to next month’s 25th

After a one-time QR link, leave the process running and it renames the group for you.

## Setup (once)

1. Install Node 20+.

```bash
npm install
cp .env.example .env
```

2. Link WhatsApp and list your groups:

```bash
npm run list-groups
```

Scan the QR code in the terminal with **WhatsApp → Linked devices**. Copy the `GROUP_JID=` line for your group into `.env`.

3. Confirm `.env`:

```env
GROUP_JID=120363...@g.us
TARGET_DAY=25
TIMEZONE=Europe/Berlin
NAME_TEMPLATE={{days}} days to go
ZERO_NAME=0 days to go
```

Your WhatsApp number must be able to **edit the group subject** (admin).

## Run (always on)

```bash
npm start
```

On start it renames immediately, then again every day at `00:00` in `TIMEZONE`.

Keep this process running on a machine that stays online (home PC, VPS, Raspberry Pi). Session files live in `auth_info/` — do not delete them or you’ll need to scan again.

### Optional: systemd (Linux VPS)

```ini
# /etc/systemd/system/whatsapp-countdown.service
[Unit]
Description=WhatsApp group countdown rename
After=network.target

[Service]
Type=simple
WorkingDirectory=/path/to/whatsapp_auto
ExecStart=/usr/bin/npm start
Restart=always
RestartSec=5
Environment=NODE_ENV=production

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl enable --now whatsapp-countdown
```

## Notes

- Uses [Baileys](https://github.com/WhiskeySockets/Baileys) (unofficial WhatsApp Web library). Use a secondary/linked device; don’t spam other automations on the same account.
- Cursor web publish hosting cannot keep a WhatsApp Web socket + QR session alive — this is meant to run as a Node process on your own always-on host.
