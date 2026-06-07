#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"
API_URL="https://thrower-rigor-gab.ngrok-free.dev/api/v1"

cleanup() {
  if [[ -n "${BACKEND_PID:-}" ]]; then
    kill "$BACKEND_PID" >/dev/null 2>&1 || true
  fi
  if [[ -n "${EXPO_PID:-}" ]]; then
    kill "$EXPO_PID" >/dev/null 2>&1 || true
  fi
  if [[ -n "${NGROK_PID:-}" ]]; then
    kill "$NGROK_PID" >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT INT TERM

export EXPO_PUBLIC_API_BASE_URL="$API_URL"
export EXPO_TUNNEL_SUBDOMAIN=true

cd "$BACKEND_DIR"

if command -v conda >/dev/null 2>&1; then
  bash -lc 'source "$HOME/miniconda3/etc/profile.d/conda.sh" && conda activate ocr-project && uvicorn app.main:app --host 0.0.0.0 --port 8000' &
  BACKEND_PID=$!
else
  uvicorn app.main:app --host 0.0.0.0 --port 8000 &
  BACKEND_PID=$!
fi

cd "$ROOT_DIR"
ngrok http 8000 >/tmp/nutrivision-ngrok.log 2>&1 &
NGROK_PID=$!

npm run start -- --tunnel --port 8081 &
EXPO_PID=$!

echo "NutriVision started."
echo "Backend: http://127.0.0.1:8000"
echo "ngrok URL: $API_URL"
echo "Expo tunnel started in background."
wait
