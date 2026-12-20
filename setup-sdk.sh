#!/bin/bash
set -eu
SDK=${SDK:-/tmp/sdk}
mkdir -p "$SDK"
cd "$SDK"
curl -fL https://dl.google.com/android/repository/build-tools_r35_linux.zip -o tools.zip
curl -fL https://dl.google.com/android/repository/platform-35_r02.zip -o platform.zip
unzip -qo tools.zip
unzip -qo platform.zip
curl -fLO https://repo.maven.apache.org/maven2/org/eclipse/jdt/ecj/3.38.0/ecj-3.38.0.jar
curl -fL https://go.dev/dl/go1.24.4.linux-amd64.tar.gz -o go.tgz
tar xf go.tgz
export GOPATH="$PWD/gopath" GOCACHE="$PWD/go-cache"
./go/bin/go install github.com/akavel/rsrc@v0.10.2
for p in nsis-common_3.11-1_all.deb nsis_3.11-1_amd64.deb; do
 curl -fLO "https://deb.debian.org/debian/pool/main/n/nsis/$p"
 dpkg-deb -x "$p" nsis
done
