#!/bin/bash
set -eu
mkdir -p dist
zip -q -r dist/OmegaMotion-Source.zip README.md THIRD_PARTY.md LICENSE CHANGELOG.md docs community native web windows android main.go tests *.sh *.py mark.svg
(cd dist && zip -q OmegaMotion-Windows-x64.zip OmegaMotion.exe)
zip -q -j dist/OmegaMotion-Windows-x64.zip README.md THIRD_PARTY.md LICENSE windows/GO-LICENSE
unzip -tq dist/OmegaMotion-Source.zip
unzip -tq dist/OmegaMotion-Windows-x64.zip
