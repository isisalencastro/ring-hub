#!/usr/bin/env bash
# Monta e renderiza o vídeo demo a partir de uma gravação (pasta com pc/, cel/ e tempos.json do gravar.mjs).
# Uso: scripts/video/fazer.sh <pasta-da-gravacao>   →   docs/img/demo.mp4 e docs/img/demo.webm
set -euo pipefail
RAIZ="$(cd "$(dirname "$0")/../.." && pwd)"
GRAV="$(cd "$1" && pwd)"
OBRA="$(mktemp -d)"
trap 'kill $SRV 2>/dev/null; rm -rf "$OBRA"' EXIT
cp "$RAIZ/scripts/video/motion.html" "$OBRA/index.html"
cp "$RAIZ/docs/marca/icones.js" "$RAIZ"/docs/fontes/geist-*.woff2 "$GRAV/tempos.json" "$OBRA/"
ln -s "$RAIZ/docs/marca/arquivos" "$OBRA/m"
ln -s "$GRAV/pc" "$OBRA/pc"
ln -s "$GRAV/cel" "$OBRA/cel"
python3 -m http.server 8844 -d "$OBRA" >/dev/null 2>&1 & SRV=$!
sleep 1
node "$RAIZ/scripts/video/render.mjs" http://localhost:8844/ "$OBRA/quadros" 30
ffmpeg -v error -y -framerate 30 -i "$OBRA/quadros/%05d.jpg" -c:v libx264 -preset slow -crf 26 -pix_fmt yuv420p -movflags +faststart "$RAIZ/docs/img/demo.mp4"
ffmpeg -v error -y -framerate 30 -i "$OBRA/quadros/%05d.jpg" -c:v libvpx-vp9 -b:v 0 -crf 40 -row-mt 1 "$RAIZ/docs/img/demo.webm"
ffmpeg -v error -y -ss 3 -i "$RAIZ/docs/img/demo.mp4" -frames:v 1 -q:v 3 "$RAIZ/docs/img/demo-capa.jpg"
echo "pronto: docs/img/demo.mp4"
