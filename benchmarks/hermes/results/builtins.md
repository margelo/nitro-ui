Promise, async, and iterator helper implementations in `InternalJavaScript` now compile through `shermes -O -g0` into C and then native machine code in the Swift package. The Hermes pin is unchanged. Extension JavaScript still uses bytecode.

This is a draft experiment: Promise and async workloads improve, but iterator helpers regress. Review that tradeoff before merging.

## Measurements

Apple M5 Max, macOS 27.0.1, Release, Hades, HEAP_HV_64, JIT off. Same pinned engine and optimized application bytecode on both sides. Fifteen fresh-process samples after three discarded runs, alternating variant order. Times below are medians; raw samples include variability and peak RSS.

| Workload | Bytecode builtins (ms) | Native builtins (ms) | Time change |
| --- | ---: | ---: | ---: |
| Runtime construction | 0.579 | 0.626 | +8.1% |
| promise-chain | 21.268 | 17.671 | -16.9% |
| async-await | 34.130 | 27.232 | -20.2% |
| async-iterator | 39.991 | 31.488 | -21.3% |
| iterator-helpers | 867.382 | 1165.188 | +34.3% |

Unstripped macOS runtime dylib: 4,649,376 to 4,924,080 bytes (+274,704, +5.9%). File reads and process launch are outside the timing intervals. These are desktop microbenchmarks, not iPhone performance claims.

## Validation

- Release SwiftPM `HermesSmokeTest` passed evaluation, Intl, collections, promises, and exception propagation.
- Every benchmark sample checked its checksum, including async iteration and iterator helpers.
- Release iOS simulator build passed. The example rendered and completed its timed state update to `Yoga :)`.
- `nm` confirms `sh_export_internal_unit` in the SwiftPM executable.

Reproduce from the repository root:

```sh
bun run --cwd packages/react-nitro-hermes build
python3 benchmarks/hermes/run.py --build-only
python3 benchmarks/hermes/run.py --skip-build --iterations 100000 --samples 15
DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer swift run -c release --package-path packages/react-nitro-hermes HermesSmokeTest
```

Harness and raw results: `benchmarks/hermes/`, `benchmarks/hermes/results/builtins-m5-max.json`. Screenshot: `benchmarks/hermes/results/native-builtins-ios.png`.
