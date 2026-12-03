param(
  [int]$BackendPort = 8080,
  [int]$VitePort = 5173
)

$ErrorActionPreference = "Stop"
$Root = $PSScriptRoot
$FrontendDir = Join-Path $Root "frontend"
$BackendDir = Join-Path $Root "backend"
$PhotosDir = Join-Path $Root "dev_test_photos"

if (-not (Test-Path $PhotosDir)) {
  Write-Error "Cartella test non trovata: $PhotosDir"
  exit 1
}

# Detect LAN IPv4 address for smartphone testing
$LanIp = (Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
  Where-Object {
    $_.IPAddress -notmatch "^127\." -and
    $_.IPAddress -notmatch "^169\.254\." -and
    $_.InterfaceAlias -notmatch "vEthernet|WSL|Loopback"
  } |
  Select-Object -First 1 -ExpandProperty IPAddress)
if (-not $LanIp) { $LanIp = "127.0.0.1" }

$viteProc = $null
$backendProc = $null

try {
  Write-Host "Avvio frontend Vite HMR su http://127.0.0.1:$VitePort (con --host per LAN)..." -ForegroundColor Cyan
  $env:VITE_DEV_PORT = "$VitePort"
  $env:VITE_DEV_CLIENT_PORT = "$BackendPort"
  $viteProc = Start-Process -FilePath "npm.cmd" `
    -ArgumentList @("run", "dev", "--", "--host", "--port", "$VitePort") `
    -WorkingDirectory $FrontendDir `
    -PassThru -NoNewWindow

  # Wait for Vite to listen
  $deadline = (Get-Date).AddSeconds(30)
  while ((Get-Date) -lt $deadline) {
    try {
      $resp = Invoke-WebRequest -Uri "http://127.0.0.1:$VitePort/__vite/@vite/client" -UseBasicParsing -TimeoutSec 2
      if ($resp.StatusCode -eq 200) { break }
    } catch {
      Start-Sleep -Milliseconds 400
    }
  }

  $goCmd = Get-Command go -ErrorAction SilentlyContinue
  if ($goCmd) {
    Write-Host "Avvio backend Go (FILEBROWSER_DEVMODE=true) su ./dev_test_photos..." -ForegroundColor Cyan
    $DevConfigPath = Join-Path $BackendDir "dev_config.yaml"
    $PhotosYamlPath = $PhotosDir.Replace("\", "/")
    @"
http:
  port: $BackendPort
  address: "0.0.0.0"
  baseURL: "/"
server:
  disablePreviews: false
  sources:
    - path: "$PhotosYamlPath"
      name: "dev_test_photos"
      config:
        defaultEnabled: true
auth:
  methods:
    noauth: true
userDefaults:
  viewMode: "icons"
  gallerySize: 4
  preview:
    image: true
    video: true
    folder: false
    popup: true
"@ | Set-Content -Path $DevConfigPath -Encoding UTF8

    $env:FILEBROWSER_DEVMODE = "true"
    $env:FILEBROWSER_DATABASE_PATH = Join-Path $BackendDir "dev_database.sqlite"
    $backendProc = Start-Process -FilePath $goCmd.Source `
      -ArgumentList @("run", ".", "-c", "dev_config.yaml") `
      -WorkingDirectory $BackendDir `
      -PassThru -NoNewWindow
  } else {
    Write-Host "Go non installato sul PC: avvio dev server Node locale su ./dev_test_photos (proxy Vite + HTTP Range)..." -ForegroundColor Yellow
    $env:DEV_PHOTOS_DIR = $PhotosDir
    $env:DEV_BACKEND_PORT = "$BackendPort"
    $env:VITE_DEV_PORT = "$VitePort"
    $backendProc = Start-Process -FilePath "node" `
      -ArgumentList @((Join-Path $Root "scripts\dev-photos-server.mjs")) `
      -WorkingDirectory $Root `
      -PassThru -NoNewWindow
  }

  Start-Sleep -Seconds 2
  Write-Host ""
  Write-Host "============================================================" -ForegroundColor Green
  Write-Host " FileBrowser Die - Ambiente di test locale pronto!" -ForegroundColor Green
  Write-Host " Cartella foto : $PhotosDir" -ForegroundColor White
  Write-Host " URL locale PC : http://localhost:$BackendPort" -ForegroundColor Cyan
  Write-Host " URL Smartphone: http://${LanIp}:$BackendPort" -ForegroundColor Cyan
  Write-Host " Premi Ctrl+C per arrestare entrambi i server." -ForegroundColor Gray
  Write-Host "============================================================" -ForegroundColor Green
  Write-Host ""

  while ($true) {
    if ($viteProc.HasExited -or $backendProc.HasExited) { break }
    Start-Sleep -Seconds 1
  }
} finally {
  Write-Host "Arresto server di sviluppo..." -ForegroundColor Yellow
  if ($backendProc -and -not $backendProc.HasExited) {
    Stop-Process -Id $backendProc.Id -Force -ErrorAction SilentlyContinue
  }
  if ($viteProc -and -not $viteProc.HasExited) {
    Stop-Process -Id $viteProc.Id -Force -ErrorAction SilentlyContinue
  }
}
