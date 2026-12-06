# Start the whole SAFTAZ site locally on Windows (needs Docker Desktop).
# Usage (from the project folder):   powershell -ExecutionPolicy Bypass -File .\scripts\start-local.ps1
# Wipe the local database and start fresh:   ... start-local.ps1 -Reset
# Stop everything:                           ... start-local.ps1 -Stop
# Open it from a phone on the same Wi-Fi:    ... start-local.ps1 -Lan
#   (anyone on that Wi-Fi can then open the test site, including the dev Admin login: use only on a trusted network)

param([switch]$Reset, [switch]$Stop, [switch]$Lan)

$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "..")
$compose = @("compose", "-f", "docker-compose.local.yml")

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
  $dockerBin = "C:\Program Files\Docker\Docker\resources\bin"
  if (Test-Path "$dockerBin\docker.exe") { $env:Path += ";$dockerBin" }
  else {
    Write-Host "Docker олдсонгүй. Docker Desktop суулгана уу: https://www.docker.com/products/docker-desktop/" -ForegroundColor Red
    exit 1
  }
}

if ($Stop) {
  & docker @compose down
  exit $LASTEXITCODE
}

$webUrl = "http://localhost:3100"
if ($Lan) {
  $ip = (Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway -and $_.NetAdapter.Status -eq 'Up' } | Select-Object -First 1).IPv4Address.IPAddress
  if (-not $ip) { Write-Host "Wi-Fi / сүлжээний IP олдсонгүй." -ForegroundColor Red; exit 1 }
  $env:SAFTAZ_BIND = "0.0.0.0"
  $env:SAFTAZ_WEB_URL = "http://${ip}:3100"
  $env:SAFTAZ_API_ORIGIN = "http://${ip}:4100"
  $webUrl = $env:SAFTAZ_WEB_URL
  Write-Host "LAN горим: $webUrl (ижил Wi-Fi дээрх утаснаас нээнэ)" -ForegroundColor Yellow
} else {
  Remove-Item Env:SAFTAZ_BIND, Env:SAFTAZ_WEB_URL, Env:SAFTAZ_API_ORIGIN -ErrorAction SilentlyContinue
}

# True when the Docker engine answers. Windows PowerShell 5.1 turns a native command's stderr into an
# error, which "Stop" would make fatal, so the check runs with errors allowed.
function Test-DockerEngine {
  $previous = $ErrorActionPreference
  $ErrorActionPreference = "Continue"
  try { & docker info *> $null; return ($LASTEXITCODE -eq 0) }
  catch { return $false }
  finally { $ErrorActionPreference = $previous }
}

# Start Docker Desktop if the engine is not running yet.
if (-not (Test-DockerEngine)) {
  $desktop = "C:\Program Files\Docker\Docker\Docker Desktop.exe"
  if (Test-Path $desktop) {
    Write-Host "Docker Desktop-ийг асааж байна..." -ForegroundColor Cyan
    Start-Process $desktop
    for ($i = 0; $i -lt 60; $i++) {
      Start-Sleep -Seconds 3
      if (Test-DockerEngine) { break }
    }
  }
  if (-not (Test-DockerEngine)) {
    Write-Host "Docker Desktop ажиллахгүй байна. Docker Desktop-оо нээгээд дахин оролдоно уу." -ForegroundColor Red
    exit 1
  }
}

if ($Reset) {
  Write-Host "Локал database-ийг устгаж байна..." -ForegroundColor Yellow
  & docker @compose down -v
}

Write-Host "Build хийж, асааж байна (анх удаа 5-10 минут болно)..." -ForegroundColor Cyan
& docker @compose up --build -d
if ($LASTEXITCODE -ne 0) {
  Write-Host "Асаахад алдаа гарлаа. Log:" -ForegroundColor Red
  & docker @compose logs --tail 80
  exit $LASTEXITCODE
}

Write-Host "Сайт бэлэн болохыг хүлээж байна..." -ForegroundColor Cyan
$ok = $false
for ($i = 0; $i -lt 90; $i++) {
  try {
    $r = Invoke-WebRequest -Uri $webUrl -UseBasicParsing -TimeoutSec 3
    if ($r.StatusCode -eq 200) { $ok = $true; break }
  } catch { }
  Start-Sleep -Seconds 2
}

if ($ok) {
  # Pages were pre-rendered during the build without the API; request them once so they refresh with real data.
  $paths = "/", "/live", "/videos", "/games", "/community", "/events", "/about"
  foreach ($round in 1..2) {
    foreach ($p in $paths) { try { Invoke-WebRequest -Uri ($webUrl + $p) -UseBasicParsing -TimeoutSec 20 | Out-Null } catch { } }
    Start-Sleep -Seconds 2
  }
  Write-Host ""
  Write-Host "  Вебсайт:   $webUrl" -ForegroundColor Green
  Write-Host "  API docs:  $($webUrl -replace ':3100', ':4100')/api/docs" -ForegroundColor Green
  Write-Host "  Нэвтрэх:   /login -> 'Локал туршилт' -> Admin эсвэл Viewer" -ForegroundColor Green
  Write-Host ""
  Write-Host "  Log харах:  docker compose -f docker-compose.local.yml logs -f"
  Write-Host "  Зогсоох:    powershell -ExecutionPolicy Bypass -File .\scripts\start-local.ps1 -Stop"
  Start-Process $webUrl
} else {
  Write-Host "Сайт асахгүй байна. Log:" -ForegroundColor Red
  & docker @compose logs --tail 80
  exit 1
}
