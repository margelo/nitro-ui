set -e
N=3
for i in $(seq 1 $N); do
  echo "===== ota-patch-benchmark run $i/$N ====="
  /usr/bin/time -v bun scripts/performance/ota-patch-benchmark.ts 2> /tmp/ota-bench-time-$i.txt
  grep -E 'Elapsed|Maximum resident' /tmp/ota-bench-time-$i.txt || true
done
echo "===== samples: $N runs of the author's benchmark (sizes in bytes; deterministic outputs expected) ====="
echo "===== environment ====="
uname -a
bun --version
nproc
grep -m1 'model name' /proc/cpuinfo || true
cat packages/nitro-hermes/compilers/linux-x64/bin/version 2>/dev/null || true
git rev-parse HEAD 2>/dev/null || true
git submodule status packages/nitro-hermes/hermes 2>/dev/null || true