#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mkdir -p build
c++ -std=c++17 -DTEST_TIMELINE native/timeline.cpp -o build/check
./build/check
export ZIG_GLOBAL_CACHE_DIR="${TMPDIR:-/tmp}/motion-zig-cache"
"${ZIG:-zig}" c++ --target=wasm32-freestanding -Os -nostdlib -fno-exceptions -fno-rtti -Wl,--no-entry -Wl,--export=sample_time -Wl,--export=source_time -Wl,--export=ease_curve native/timeline.cpp -o web/timeline.wasm
c++ -std=c++17 -O3 -ffp-contract=off -DTEST_GRADE native/grade.cpp -o build/check-grade
./build/check-grade
"${ZIG:-zig}" c++ --target=wasm32-freestanding -O3 -ffp-contract=off -nostdlib -fno-exceptions -fno-rtti \
  -Wl,--no-entry -Wl,--export-memory -Wl,--export=grade_pixels -Wl,--export=grade_capacity \
  -Wl,--export=grade_tones -Wl,--export=grade_maps -Wl,--export=prepare_grade \
  -Wl,--export=grade_block native/grade.cpp -o web/grade.wasm
