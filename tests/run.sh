#!/bin/bash
set -eu
export HOME=/tmp
ffmpeg -loglevel error -f lavfi -i testsrc2=size=320x180:duration=2 -f lavfi -i sine=frequency=440:duration=2 -c:v libx264 -c:a aac -y /tmp/clip.mp4
mkdir -p dist
python -m http.server 8778 --bind 127.0.0.1 -d web >/tmp/server.log 2>&1 &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
node tests/editor.cjs
ffprobe -v error -show_entries stream=codec_name,duration,width,height /tmp/export.mp4
