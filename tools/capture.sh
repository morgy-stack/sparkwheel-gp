#!/usr/bin/env bash
# Render the game's own screenshot scenes in headless Chrome and save them as JPEGs (WSL: the
# Windows Chrome install; set CHROME to use another). Each <name>:<scene> pair writes <name>.jpg.
#   tools/capture.sh <out-dir> [port] [name:scene ...]   (serve game/ first: node serve.ts --port <port>)
set -e
OUT=$(realpath "$1"); PORT=${2:-8765}; shift 2 || true
SHOTS=${*:-1-cover:cover 2-grid:grid 3-chaos:chaos 4-finish:finish}
CH=${CHROME:-"/mnt/c/Program Files/Google/Chrome/Application/chrome.exe"}
WOUT=$(wslpath -w "$OUT" 2>/dev/null || echo "$OUT")
PROF='C:\Windows\Temp\sparkwheel-shot-profile'
mkdir -p "$OUT"
for pair in $SHOTS; do
  name=${pair%%:*}; scene=${pair##*:}
  timeout 90 "$CH" --headless=new --hide-scrollbars --user-data-dir="$PROF" --window-size=1280,720 \
    --virtual-time-budget=10000 --screenshot="$WOUT\\$name.jpg" "http://127.0.0.1:$PORT/?shot=$scene" >/dev/null 2>&1 || true
  echo "$name: $(stat -c '%s bytes, %y' "$OUT/$name.jpg" 2>/dev/null || echo missing)"
done
