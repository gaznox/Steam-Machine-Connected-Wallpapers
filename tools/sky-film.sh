#!/usr/bin/env bash
# A minute of the night scene at real speed, a storm hour in a minute and a
# whole day in a minute. Run the two builds first.
set -euo pipefail
mkdir -p review
film(){ local out=$1; shift; node tools/sky-film.js "$@" | ffmpeg -hide_banner -loglevel error -y -f image2pipe -c:v mjpeg -framerate 30 -i pipe:0 -an -vf scale=out_range=tv -c:v libx264 -preset slow -threads 8 -crf "${CRF:-22}" -maxrate 3500k -bufsize 7000k -pix_fmt yuv420p -movflags +faststart "review/$out"; }
case "${1:-all}" in real|all) film live-real-speed.mp4 night "${START:-2026-12-24T21:00:00}" 60 1800 "${WIDTH:-1920}";; esac
case "${1:-all}" in hour|all) film live-one-hour.mp4 cycle "${START:-2026-12-24T13:00:00}" 3600 1800 "${WIDTH:-1920}";; esac
case "${1:-all}" in day|all) film live-one-day.mp4 cycle "${START:-2026-12-24T00:00:00}" 86400 1800 "${WIDTH:-1920}";; esac
# Ten unbroken minutes exactly as the screensaver would play them.
if [ "${1:-all}" = watch ]; then WATCH=${WATCH:-7} film ten-minutes.mp4 cycle "${START:-2026-12-24T18:02:00}" 600 18000 "${WIDTH:-1920}"; fi
# One thing at real speed: clip NAME night|cycle START SECONDS. EVENTS, ROOMS,
# CROP and FROM are explained in sky-film.js.
if [ "${1:-all}" = clip ]; then film "$2.mp4" "$3" "$4" "$5" "$(($5*30))" "${WIDTH:-1920}"; fi
# Close-ups around one spot, night then day. CROP is left,top,width.
if [ "${1:-all}" = close ]; then
  export CROP=${CROP:-1290,490,220} FROM=${FROM:-104}; WIDTH=${WIDTH:-1280}
  film part-1.mp4 night "${NIGHT:-2026-12-24T22:20:00}" 30 900 "$WIDTH"
  film part-2.mp4 cycle "${DAY:-2026-12-20T12:40:00}" 20 600 "$WIDTH"
  printf "file part-1.mp4\nfile part-2.mp4\n" > review/parts.txt
  ffmpeg -hide_banner -loglevel error -y -f concat -i review/parts.txt -c copy -movflags +faststart "review/${2:-close}.mp4"
  rm review/part-1.mp4 review/part-2.mp4 review/parts.txt
fi
