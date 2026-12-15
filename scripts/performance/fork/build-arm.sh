#!/usr/bin/env bash
set -euo pipefail

# Only source files and toolchains have mounts. Compilers and lifecycle scripts run here.
cp -R /source checkout
cd checkout
git submodule update --init --depth 1 --recursive
python3 -I /benchmark/prepare.py "$PWD" "$1"
bun install
cd apps/example
bun run android --release --build-only --abi arm64-v8a
metadata=.nitro/android/apks/release.json
apk=$(jq -er '.elements | select(length == 1) | .[0].outputFile' "$metadata")
cp "$apk" /home/ubuntu/app.apk
