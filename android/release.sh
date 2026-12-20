#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
: "${MOTION_KEYSTORE:?Specify an existing production keystore path}"
: "${MOTION_ALIAS:?Specify the production key alias}"
B="${SDK:-/tmp/sdk}/android-15"
"$B/apksigner" sign --ks "$MOTION_KEYSTORE" --ks-key-alias "$MOTION_ALIAS" --out dist/OmegaMotion-release.apk build/aligned.apk
"$B/apksigner" verify --verbose --print-certs dist/OmegaMotion-release.apk
