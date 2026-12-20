#!/usr/bin/env bash
# Films of the living forest, under a memory cap.
#   bash tools/trail-film.sh NAME "START_ISO|SECONDS|FRAMES|CROP|FROM|EVENTS|ROOMS" ...
# Each further argument is one shot. Everything after FRAMES may be left out.
# RATE is the most kilobits a second may take. WATCH=7 leaves events to chance.
set -euo pipefail
cd "$(dirname "$0")/.."
name=$1; shift
work=$(mktemp -d); trap 'rm -rf "$work"' EXIT
cap=(); command -v systemd-run >/dev/null && cap=(systemd-run --user --scope -q -p MemoryMax=8G -p MemorySwapMax=0)
n=0
for shot in "$@"; do
  IFS='|' read -r iso seconds frames crop from events rooms <<<"$shot"
  n=$((n+1))
  CROP=${crop:-} FROM=${from:-60} EVENTS=${events:-} ROOMS=${rooms:-} "${cap[@]}" node tools/sky-film.js trail "$iso" "$seconds" "$frames" 1920 |
    ffmpeg -hide_banner -loglevel error -y -f image2pipe -c:v mjpeg -framerate 30 -i pipe:0 -an -vf scale=1920:1080:out_range=tv \
    -c:v libx264 -preset slow -crf 22 -maxrate "${RATE:-5000}k" -bufsize "$((2*${RATE:-5000}))k" -pix_fmt yuv420p "$work/$n.mp4"
  echo "file '$work/$n.mp4'" >>"$work/list"
done
ffmpeg -hide_banner -loglevel error -y -f concat -safe 0 -i "$work/list" -c copy -movflags +faststart "review/$name.mp4"
ls -la "review/$name.mp4"
