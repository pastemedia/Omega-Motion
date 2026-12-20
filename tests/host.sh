#!/bin/bash
set -eu
export HOME=/tmp
export EDITOR_URL=http://127.0.0.1:43821
OMEGA_TEST=1 /tmp/sdk/host &
server=$!
trap 'kill "$server" 2>/dev/null || true' EXIT
node tests/editor.cjs
ffprobe -v error -show_entries stream=codec_name,duration,width,height /tmp/export.mp4
