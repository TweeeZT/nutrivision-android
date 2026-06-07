param(
    [string]$NgrokUrl = "https://thrower-rigor-gab.ngrok-free.dev",
    [string]$WslBackendPath = "/mnt/s/Skripsi/NutriVision/backend",
    [string]$CondaEnv = "ocr-project",
    [int]$BackendPort = 8000,
    [switch]$SkipExpoTunnel
)

$ErrorActionPreference = "Stop"

function Test-Command([string]$Name) {
    return [bool](Get-Command $Name -ErrorAction SilentlyContinue)
}

function Start-DetachedProcess([string]$FilePath, [string[]]$Arguments, [string]$Title) {
    Start-Process -FilePath $FilePath -ArgumentList $Arguments -WindowStyle Normal | Out-Null
    Write-Host "$Title started."
}

$apiBaseUrl = "$NgrokUrl/api/v1"
$root = Resolve-Path (Join-Path $PSScriptRoot "..\..")

Write-Host "NutriVision dev launcher"
Write-Host "API base URL: $apiBaseUrl"

# Set the Expo env var for the current session and any child processes.
$env:EXPO_PUBLIC_API_BASE_URL = $apiBaseUrl
$env:EXPO_TUNNEL_SUBDOMAIN = "true"

if (Test-Command "wsl") {
    $backendCmd = @"
source ~/miniconda3/etc/profile.d/conda.sh
conda activate $CondaEnv
cd $WslBackendPath
uvicorn app.main:app --host 0.0.0.0 --port $BackendPort
"@
    Start-Process -FilePath "wsl" -ArgumentList @("bash", "-lc", $backendCmd) -WindowStyle Normal | Out-Null
    Write-Host "Backend started in WSL."
} elseif (Test-Command "uvicorn") {
    Start-DetachedProcess -FilePath "uvicorn" -Arguments @("app.main:app", "--host", "0.0.0.0", "--port", "$BackendPort") -Title "Backend"
} else {
    throw "Tidak menemukan wsl atau uvicorn."
}

if (Test-Command "ngrok") {
    Start-DetachedProcess -FilePath "ngrok" -Arguments @("http", "$BackendPort") -Title "ngrok"
} else {
    Write-Host "ngrok tidak ditemukan di PATH Windows. Buka ngrok manual dengan: ngrok http $BackendPort"
}

if (-not $SkipExpoTunnel) {
    if (Test-Command "npm") {
        Start-Process -FilePath "npm" -ArgumentList @("run", "start", "--", "--tunnel", "--port", "8081") -WorkingDirectory $root -WindowStyle Normal | Out-Null
        Write-Host "Expo tunnel started."
    } else {
        Write-Host "npm tidak ditemukan di PATH Windows. Jalankan expo manual dengan: npm run start -- --tunnel"
    }
}

Write-Host "Done. Jika Expo sudah terbuka, scan QR dan gunakan app dari HP via ngrok."
