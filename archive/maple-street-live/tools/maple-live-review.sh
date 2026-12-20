#!/usr/bin/env bash
# Two silent 4K films: the street in real time, and a full 20 minute timetable
# as a time-lapse that also runs from afternoon into night.
set -euo pipefail
mkdir -p review
film(){ node tools/maple-live-review.js film "${@:2}" | ffmpeg -hide_banner -loglevel error -y -f rawvideo -pix_fmt rgba -video_size 3840x2160 -framerate 30 -i pipe:0 -an -c:v libx264 -preset veryfast -threads 6 -crf 17 -pix_fmt yuv420p -movflags +faststart "review/$1"; }
film maple-live-4k.mp4 596 40 13
film maple-live-evening-4k.mp4 470 20 18.2
film maple-live-timelapse-4k.mp4 0 60 15.5 21 20
