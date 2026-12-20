#!/usr/bin/env bash
# One hour in a minute at 4K, then a whole day in two minutes.
set -euo pipefail
mkdir -p review
encode(){ ffmpeg -hide_banner -loglevel error -y -f image2pipe -c:v mjpeg -framerate "$1" -i pipe:0 -an -vf scale=out_range=tv -c:v libx264 -preset medium -threads 8 -crf "$2" -pix_fmt yuv420p -movflags +faststart "$3"; }
case "${1:-all}" in hour|all) node tools/sky-film.js 2026-12-24T17:00:00 1 1800 3840 | encode 30 20 review/sky-one-hour-4k.mp4;; esac
case "${1:-all}" in day|all) node tools/sky-film.js 2026-12-24T00:00:00 24 7200 2560 | encode 60 21 review/sky-one-day.mp4;; esac
