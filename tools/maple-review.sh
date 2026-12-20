#!/usr/bin/env bash
set -euo pipefail
mkdir -p review
node tools/maple-review.js review
node tools/maple-review.js review --film | ffmpeg -hide_banner -loglevel error -y -f rawvideo -pix_fmt rgba -video_size 3840x2160 -framerate 30 -i pipe:0 -an -c:v libx264 -preset veryfast -threads 6 -crf 15 -pix_fmt yuv420p -movflags +faststart review/maple-street-4k.mp4
