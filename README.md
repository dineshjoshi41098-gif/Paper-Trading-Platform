# TradeDesk Paper

Free Indian F&O Paper Trading Terminal powered by FastAPI, SQLite, and a 30-second NSE Option Chain + Greeks feed.

## Quick Start (Windows)

```powershell
# Double-click start_local.bat OR run:
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Open **http://127.0.0.1:8000** in your browser.

## Share a Public Link on WhatsApp (from your PC)

1. Install Cloudflare Tunnel once: `winget install --id Cloudflare.cloudflared`
2. Run `.\start_tunnel.ps1`
3. Copy the `https://....trycloudflare.com` URL and share it on WhatsApp!

## Cloud Deployment (Render / Railway / VPS)

- Uses the included `Dockerfile` or `Procfile`.
- Set environment variables:
  - `ADMIN_EMAIL` (default: `admin@tradedesk.local`)
  - `ADMIN_PASSWORD` (default: `Admin@12345` — **change before sharing publicly!**)
  - `GA4_MEASUREMENT_ID` (optional, e.g. `G-XXXXXXXXXX`)
  - `DB_PATH` (default: `./tradedesk.db`, mount a persistent volume in production)

## Tester Analytics

Log in with the **Admin** account and click the **Admin Analytics** tab (`/admin`) to view visitor counts, signups, feature click counts, and recent user events.
