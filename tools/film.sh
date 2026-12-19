#!/usr/bin/env bash
set -euo pipefail
mkdir -p review
node tools/film.js | ffmpeg -hide_banner -loglevel error -y -f rawvideo -pix_fmt rgba -video_size 3840x2160 -framerate 30 -i pipe:0 -an -c:v libx264 -preset veryfast -threads 6 -crf 14 -pix_fmt yuv420p -movflags +faststart review/last-train-4k.mp4
ffmpeg -hide_banner -loglevel error -y -i review/last-train-4k.mp4 -vf crop=1600:1440:846:612 -c:v libx264 -threads 6 -crf 12 -preset veryfast -movflags +faststart -an review/steam-detail.mp4
