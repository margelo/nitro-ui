#!/usr/bin/env bash
set -euo pipefail
B=bench/multipart
J="java -Xms2g -Xmx2g -XX:+UseParallelGC"
# Base and head alternate in separate JVMs: 3 rounds per payload size. Each JVM runs 64 samples of 16 encodes after warmup.
for size in 262144 2097152; do
  for round in 1 2 3; do
    for arm in base head; do
      echo -n "round=$round "
      $J -cp "$B/out/$arm.jar" com.margelo.nitro.networking.BenchKt "$arm" "$size" 60 64 16
    done
  done
done
echo "== scope: HotSpot JVM, MultipartBody.encode only (in-memory form: text part + byte part of payload bytes); not ART/device, no Cronet =="
echo "== environment =="
java -version 2>&1
"$B/tools/kotlinc/bin/kotlinc" -version 2>&1 || true
uname -a
nproc
grep -m1 'model name' /proc/cpuinfo || true
free -m | head -2
