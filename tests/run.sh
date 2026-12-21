#!/bin/bash
set -eu
export HOME=/tmp
ffmpeg -loglevel error -f lavfi -i testsrc2=size=320x180:duration=2 -f lavfi -i sine=frequency=440:duration=2 -c:v libx264 -c:a aac -y /tmp/clip.mp4
mkdir -p dist
port=$((20000 + RANDOM))
export EDITOR_URL="http://127.0.0.1:$port"
python -m http.server "$port" --bind 127.0.0.1 -d web >/tmp/server.log 2>&1 &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
node tests/editor.cjs
node tests/phases.cjs
node tests/navigation.cjs
node tests/captions.cjs
node tests/packs.cjs
node tests/colour.cjs
node tests/match.cjs
node tests/tracking.cjs
node tests/privacy.cjs
node tests/transitions.cjs
node tests/speed.cjs
node tests/workspace.cjs
node tests/precision.cjs
node tests/production.cjs
node tests/finish.cjs
node tests/rhythm.cjs
node tests/post.cjs
node tests/media.cjs
node tests/finish37.cjs
node tests/studio38.cjs
node tests/finish39.cjs
node tests/studio40.cjs
node tests/studio41.cjs
node tests/studio42.cjs
node tests/studio43.cjs
node tests/studio44.cjs
node tests/studio45.cjs
node tests/studio46.cjs
node tests/studio47.cjs
node tests/studio48.cjs
node tests/studio49.cjs
node tests/studio50.cjs
node tests/studio51.cjs
node tests/studio52.cjs
node tests/studio53.cjs
node tests/studio54.cjs
node tests/studio55.cjs
node tests/benchmark.cjs
ffprobe -v error -show_entries stream=codec_name,duration,width,height /tmp/export.mp4
test "$(ffprobe -v error -select_streams v:0 -show_entries stream=nb_frames -of csv=p=0 /tmp/export.mp4)" = 60
