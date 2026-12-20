#!/usr/bin/env bash
# A minute of the night scene at real speed, a storm hour in a minute and a
# whole day in a minute. Run the two builds first.
set -euo pipefail
mkdir -p review
film(){ local out=$1; shift; node tools/sky-film.js "$@" | ffmpeg -hide_banner -loglevel error -y -f image2pipe -c:v mjpeg -framerate 30 -i pipe:0 -an -vf scale=out_range=tv -c:v libx264 -preset slow -threads 8 -crf "${CRF:-22}" -maxrate 3500k -bufsize 7000k -pix_fmt yuv420p -movflags +faststart "review/$out"; }
case "${1:-all}" in real|all) film live-real-speed.mp4 night "${START:-2026-12-24T21:00:00}" 60 1800 "${WIDTH:-1920}";; esac
case "${1:-all}" in hour|all) film live-one-hour.mp4 cycle "${START:-2026-12-24T13:00:00}" 3600 1800 "${WIDTH:-1920}";; esac
case "${1:-all}" in day|all) film live-one-day.mp4 cycle "${START:-2026-12-24T00:00:00}" 86400 1800 "${WIDTH:-1920}";; esac
