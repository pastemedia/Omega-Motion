#!/bin/bash
set -eu
export HOME=/tmp EDITOR_URL=http://127.0.0.1:8779
python -m http.server 8779 --bind 127.0.0.1 -d web >/tmp/demoserver.log 2>&1 &
server=$!
trap 'kill "$server"' EXIT
node tests/demo.cjs
ffprobe -v error -show_entries stream=codec_name,duration,width,height dist/Into-the-wild.mp4
