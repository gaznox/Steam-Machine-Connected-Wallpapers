#!/usr/bin/env bash
# Recreates the Lantern Trail previews from the live view. Needs a GPU and a
# build: npm run trail
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p review
cap=(); command -v systemd-run >/dev/null && cap=(systemd-run --user --scope -q -p MemoryMax=8G -p MemorySwapMax=0)
MOON=1798178400000
"${cap[@]}" node tools/look.js review/trail.png 2 960 '[["trail",{"hour":17.6,"sky":"scattered","time":60,"air":{"open":1,"mist":0.4,"wet":0.9}}],["trail",{"hour":12.5,"sky":"scattered","time":419,"air":{"open":1,"mist":0.4,"wet":0.3}}],["trail",{"hour":22,"utc":'$MOON',"sky":"scattered","time":90,"air":{"open":1,"mist":0.6,"wet":0.8}}],["trail",{"hour":16,"sky":"storm","time":200,"air":{"open":0,"mist":0.5,"wet":1,"drip":1,"rain":0.9}}]]'
"${cap[@]}" node tools/look.js review/trail-lanterns.png 2 960 '[["trail",{"hour":22,"sky":"scattered","time":102,"crop":[1290,440,382]}],["trail",{"hour":22,"sky":"scattered","time":102,"crop":[290,370,420]}],["trail",{"hour":22,"sky":"scattered","time":102,"crop":[210,118,192]}],["trail",{"hour":22,"sky":"scattered","time":102,"crop":[500,545,380]}]]'
# Late afternoon to moonrise in eighteen seconds.
FROM=60 "${cap[@]}" node tools/sky-film.js trail "${START:-2026-12-24T16:20:00}" 21600 540 3840 |
  ffmpeg -hide_banner -loglevel error -y -f image2pipe -c:v mjpeg -framerate 30 -i pipe:0 -an -vf scale=3840:2160:out_range=tv \
  -c:v libx264 -preset slow -crf 22 -maxrate 14000k -bufsize 28000k -pix_fmt yuv420p -movflags +faststart review/lantern-trail-4k.mp4
