Release bundles now use the pinned `hermesc -O -g0 -emit-binary` compiler. The example builds its bundle as an Xcode build phase and loads `main.hbc` in Release; Debug still loads source. Both modes select the corresponding React environment, and unresolved imports fail the build.

The output is published only after compilation succeeds. The host tool build now includes `hermesc` alongside `shermes`.

## Measurements

Apple M5 Max, macOS 27.0.1, native builtin VM from the preceding PR, JIT off. Both inputs bundle production React 19.3 and reconciler 0.34. Fifteen alternating fresh-process samples after three discarded runs.

| Metric | Production source | Optimized bytecode |
| --- | ---: | ---: |
| Bundle preparation (ms) | 0.001 | 0.001 |
| Bundle evaluation (ms) | 2.757 | 0.064 |
| First 100,000 element operations (ms) | 143.432 | 86.717 |
| Peak resident memory (bytes) | 18,857,984.000 | 13,762,560.000 |
| Bundle size (bytes) | 408,955 | 194,292 |

Source compilation is lazy, so its compilation cost appears in evaluation and first execution. These figures compare the actual loading paths, including compiler optimization differences; they do not isolate steady-state interpreter speed. The element workload exercises `createElement`, `Children.map`, and `cloneElement`, and checks the accumulated result. It does not render through the reconciler.

## Validation

- Three Bun tests passed: development/production selection, real bytecode magic, and preserving the prior artifact after failure.
- Bundler and runtime TypeScript checks passed.
- Release iOS simulator build passed and packaged a 209,364-byte Hermes bytecode bundle.
- The simulator displayed `Yoga :)` after its timed React state update.

```sh
bun test packages/bundler/tests
bunx tsc --project packages/bundler/tsconfig.json --noEmit
bunx tsc --project packages/react-nitro-runtime/tsconfig.json --noEmit
python3 benchmarks/hermes/bytecode.py
```

Raw samples: `benchmarks/hermes/results/bytecode-m5-max.json`. Rendering evidence: `benchmarks/hermes/results/release-bytecode-ios.png`.
