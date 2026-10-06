# Native React and React Nitro framework

This opt-in experiment compiles production React, react-reconciler, scheduler,
and the React Nitro runtime/renderer/networking JavaScript with the pinned
`shermes -O -g0 -emit-c`. Clang compiles that C into the app. Application
components stay Hermes bytecode and use the same React singleton.

Measured on Apple M5 Max, macOS 27.0.1, pinned Hermes
`7e5dfcd59b58d87aad5ea4834dc31355374f3c1c`, native internal builtins, JIT off.
Three fresh-process warmups are discarded, followed by 15 alternating pairs.
The workload mounts 50 text labels and performs 5,000 state updates. Every
update checks the label count, last label text, and first label's Yoga height.

| Median | Framework bytecode | Native framework | Change |
| --- | ---: | ---: | ---: |
| Framework initialization | 0.1028 ms | 0.1048 ms | +1.9% |
| 250,000 label updates | 283.697 ms | 176.231 ms | -37.9% |
| Peak process RSS | 15,777,792 B | 15,990,784 B | +1.3% |

The renderer and Yoga are real; UIKit views, timers, and other HybridObjects
are JS stand-ins. Text uses fixed measurement dimensions. These numbers exclude
Swift/JSI property calls, UIKit measurement, process launch, and file reads.
They do not predict device frame rate. Both variants use identical application
bytecode. The raw samples are in [framework-m5-max.json](framework-m5-max.json).

The desktop runner grows from 212,768 B to 1,529,600 B; the bytecode framework
was 210,876 B. The arm64 iOS Simulator Release executable grows from
9,379,072 B to 10,741,104 B, while its application bundle shrinks from
209,364 B to 1,972 B. These are uncompressed build outputs, not App Store sizes.

Reproduce after building the pinned compilers and benchmark runtime:

```sh
python3 benchmarks/hermes/framework.py --build-only
python3 benchmarks/hermes/framework.py --skip-build --samples 15 --iterations 5000
```

The module manifest guards against stale native code at build time and a
mismatched app bundle at runtime. Four bundler tests pass, including module
identity and mismatch rejection. The native iOS Release build passes and
contains `sh_export_nitro_framework`.

The first simulator launch showed a blank screen. Subsequent installs/launches
stalled in CoreSimulator, including after restarting the test device. A fresh
test device is also stuck in its initial AddressBook migration. Native framework
rendering on iOS is therefore still unverified. The earlier bytecode and native
builtin checks passed separately; those screenshots do not validate this mode.
