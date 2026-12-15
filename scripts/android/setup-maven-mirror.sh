#!/usr/bin/env bash
set -euo pipefail

script_dir=$(dirname "$0")
gradle_home="${GRADLE_USER_HOME:-$HOME/.gradle}"
mkdir -p "$gradle_home/init.d"
cp "$script_dir/maven-central-mirror.init.gradle" "$gradle_home/init.d/"
