#!/bin/bash
set -eu
cd "$(dirname "$0")"
SDK=${SDK:-/tmp/sdk}
B=$SDK/android-15
J=$SDK/android-35/android.jar
mkdir -p build/classes dist
export PATH="$SDK/go/bin:$PATH"
export GOCACHE="$SDK/go-cache"
"$SDK/gopath/bin/rsrc" -ico windows/icon.ico -o resource.syso
GO111MODULE=off GOOS=windows GOARCH=amd64 go build -trimpath -ldflags "-H windowsgui -s -w" -o dist/OmegaMotion.exe .
"$B/aapt" package -f -M android/AndroidManifest.xml -S android/res -I "$J" -F build/unsigned.apk
python assets.py
java -jar "$SDK/ecj-3.38.0.jar" -proc:none -1.8 -bootclasspath "$J:$B/core-lambda-stubs.jar" -d build/classes android/Main.java
"$B/d8" --min-api 29 --lib "$J" --output build build/classes/studio/omegamotion/editor/*.class
(cd build && zip -q unsigned.apk classes.dex)
"$B/zipalign" -f 4 build/unsigned.apk build/aligned.apk
if [ ! -f "$SDK/debug.jks" ]; then
 keytool -genkeypair -keystore "$SDK/debug.jks" -storepass android -keypass android -alias debug -keyalg RSA -validity 3650 -dname "CN=Omega Motion Development"
fi
"$B/apksigner" sign --ks "$SDK/debug.jks" --ks-pass pass:android --out dist/OmegaMotion-debug.apk build/aligned.apk
"$B/apksigner" verify dist/OmegaMotion-debug.apk
python assets.py verify
if [ -x "$SDK/nsis/usr/bin/makensis" ]; then
 NSISDIR="$SDK/nsis/usr/share/nsis" "$SDK/nsis/usr/bin/makensis" -V2 windows/setup.nsi
elif command -v makensis >/dev/null; then
 makensis -V2 windows/setup.nsi
fi
