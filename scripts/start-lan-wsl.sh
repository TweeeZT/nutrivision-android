#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

detect_windows_lan_ip() {
  if command -v powershell.exe >/dev/null 2>&1; then
    powershell.exe -NoProfile -Command "\
      \$route = Get-NetRoute -DestinationPrefix '0.0.0.0/0' -ErrorAction SilentlyContinue | Sort-Object RouteMetric, InterfaceMetric | Select-Object -First 1; \
      if (\$route) { \
        Get-NetIPAddress -AddressFamily IPv4 -InterfaceIndex \$route.InterfaceIndex -ErrorAction SilentlyContinue | \
          Where-Object { \$_.IPAddress -notlike '169.254.*' -and \$_.IPAddress -ne '127.0.0.1' } | \
          Select-Object -First 1 -ExpandProperty IPAddress \
      }" | tr -d '\r' | awk 'NF { print; exit }'
  fi
}

HOST_IP="${REACT_NATIVE_PACKAGER_HOSTNAME:-}"

if [[ -z "$HOST_IP" ]]; then
  HOST_IP="$(detect_windows_lan_ip || true)"
fi

if [[ -z "$HOST_IP" ]]; then
  echo "Tidak bisa mendeteksi IP LAN Windows otomatis."
  echo "Jalankan ulang dengan:"
  echo "  REACT_NATIVE_PACKAGER_HOSTNAME=<IP_WIFI_WINDOWS> npm run start:lan"
  exit 1
fi

export REACT_NATIVE_PACKAGER_HOSTNAME="$HOST_IP"

echo "Using Windows LAN IP for Expo Go: $REACT_NATIVE_PACKAGER_HOSTNAME"
echo "Make sure scripts/windows/setup-wsl-portproxy.ps1 has been run as Administrator."

cd "$ROOT_DIR"
npx expo start --lan --port 8081
