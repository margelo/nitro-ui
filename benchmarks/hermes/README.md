# Hermes compilation benchmarks

Run on macOS after installing dependencies and building the pinned host compilers:

```sh
bun run --cwd packages/react-nitro-hermes build
python3 benchmarks/hermes/run.py --build-only
python3 benchmarks/hermes/run.py --skip-build --iterations 100000 --samples 15
```

Finish other builds before collecting measurements. The script builds the same
Hermes commit twice with Release optimization, Hades GC, 64-bit heap values,
Intl enabled, and JIT disabled. Only `HERMESVM_INTERNAL_JAVASCRIPT_NATIVE` differs.
The application workload is optimized bytecode in both variants.

Each sample runs in a fresh process. Three initial process runs per variant are
discarded, then variant order alternates for 15 measured pairs per workload.
`Runner.cpp` uses a monotonic C++ clock to separate runtime construction, bundle
preparation, bundle evaluation, and workload execution including draining
microtasks. Bundle file reads and process launch are outside these intervals.
Every sample checks its result before it can enter the report. These are desktop
microbenchmarks, not mobile frame-rate or physical-device startup measurements.

JSON results retain every sample, toolchain and machine metadata, peak resident
memory (macOS bytes), and the size of each unstripped runtime dylib. The `empty`
case is useful for comparing runtime construction independently of workload
execution. Simulator screenshots verify rendering only and are not timing data.
