# Quick-start Cloudflare Tunnel to share TradeDesk Paper on WhatsApp

$ErrorActionPreference = "Stop"
$localExe = Join-Path $PSScriptRoot "cloudflared.exe"
$cfCmd = Get-Command cloudflared -ErrorAction SilentlyContinue
$cfPath = if ($cfCmd) { $cfCmd.Source } elseif (Test-Path $localExe) { $localExe } else { $null }

if (-not $cfPath) {
    Write-Host "cloudflared.exe not found! Download it once into this folder by running:" -ForegroundColor Yellow
    Write-Host '  Invoke-WebRequest "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe" -OutFile ".\cloudflared.exe"' -ForegroundColor White
    exit 1
}

$alreadyRunning = Get-NetTCPConnection -LocalPort 8000 -State Listen -ErrorAction SilentlyContinue
$server = $null
if (-not $alreadyRunning) {
    Write-Host "Starting TradeDesk Paper locally on port 8000..." -ForegroundColor Cyan
    $server = Start-Process -FilePath "$PSScriptRoot\.venv\Scripts\python.exe" -ArgumentList "-m uvicorn app.main:app --host 127.0.0.1 --port 8000" -PassThru
    Start-Sleep -Seconds 3
} else {
    Write-Host "Using already-running TradeDesk Paper on port 8000..." -ForegroundColor Cyan
}

Write-Host "Opening public Cloudflare Tunnel (copy the https://*.trycloudflare.com link for WhatsApp)..." -ForegroundColor Green
try {
    & $cfPath tunnel --url http://127.0.0.1:8000
} finally {
    if ($server -and -not $server.HasExited) {
        Stop-Process -Id $server.Id -Force
    }
}
