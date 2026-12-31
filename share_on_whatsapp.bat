@echo off
cd /d "%~dp0"
echo Starting TradeDesk Paper public WhatsApp link...
echo Wait 5-10 seconds for the https://...trycloudflare.com link below.
echo Keep this black window open while testers use the link.
echo.
"%~dp0cloudflared.exe" tunnel --url http://127.0.0.1:8000
pause
