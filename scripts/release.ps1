param(
  [string]$Message = ""
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$VersionFile = Join-Path $Root "VERSION"

$utf8NoBom = New-Object System.Text.UTF8Encoding $false
if (-not (Test-Path $VersionFile)) {
  [System.IO.File]::WriteAllText($VersionFile, "1.0.1", $utf8NoBom)
}

$current = (Get-Content -Path $VersionFile -Raw).Trim([char]0xFEFF).Trim()
if ($current -match '^(\d+)\.(\d+)\.(\d+)$') {
  $major = [int]$Matches[1]
  $minor = [int]$Matches[2]
  $patch = [int]$Matches[3] + 1
  $next = "$major.$minor.$patch"
} else {
  Write-Error "Formato VERSION non valido: '$current' (atteso X.Y.Z)"
  exit 1
}

Set-Location $Root
[System.IO.File]::WriteAllText($VersionFile, $next, $utf8NoBom)

Write-Host "Versione aggiornata: $current -> $next" -ForegroundColor Cyan

$commitMsg = if ($Message) { $Message } else { "chore: release Die v$next" }
git add VERSION
git commit -m $commitMsg
git push

Write-Host "Push completato per Die v$next (tag Docker :latest e :$next)." -ForegroundColor Green
