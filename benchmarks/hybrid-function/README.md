This benchmark compares the current `HybridFunction` with the header from a supplied Git revision. It loads that header under a different class name so both implementations run in the same Hermes runtime, using the same method pointers and native instances. It does not change registration from an abstract spec to a concrete implementation between measurements.

The final-receiver optimization uses exact RTTI equality and `dynamic_cast<void*>` to recover the complete object, then moves the existing shared ownership into an aliasing `shared_ptr`. Abstract specs and other non-final receiver types continue using `dynamic_pointer_cast`. This applies to methods, raw methods, getters, and setters registered on a final C++ class, including `HybridNitroModulesProxy`. Generated methods registered on abstract specs keep the general path.

Measured on Apple M5 Max (arm64), macOS 27.0, Apple Clang 21.0.0, C++20, `-O3 -DNDEBUG`, without LTO. Hermes JIT is disabled. Baseline: `9865cbd0b062f94a29d0432c2298831b759c5692`; Hermes source revision: `7e5dfcd59b58d87aad5ea4834dc31355374f3c1c`, using prebuilt release SwiftPM object files.

| Receiver/method | Before (ns/call) | After (ns/call) | Latency change |
|---|---:|---:|---:|
| Final class, simple hierarchy | 42.02 | 32.63 | -22.3% |
| Final class, virtual diamond | 43.14 | 32.80 | -24.0% |
| Final class, raw method | 42.39 | 32.51 | -23.3% |
| Nitro proxy, existing binding | 35.62 | 27.84 | -21.8% |
| Abstract spec, simple hierarchy | 43.58 | 43.70 | +0.3% |
| Abstract spec, virtual diamond | 91.13 | 91.35 | +0.2% |
| Non-final base with subclass override | 45.94 | 46.22 | +0.6% |

Values include a JS loop, prototype property lookup, HostFunction dispatch, argument/result conversion, and the native call. They are medians of 21 shuffled rounds of 1,000,000 calls per case, following 100,000 warmup calls per case. Checksums validate every round. Methods/factories are compiled separately to keep the native implementations opaque to the benchmark translation unit. Object allocation, compilation, warmup, and correctness checks are outside the timed intervals.

The final typed and raw fixtures add an instance field to one numeric argument. The real Nitro proxy case calls `debug_getTotalAllocatedHybridObjects()` with no arguments. The abstract and non-final cases are controls for preserving subclass dispatch. These are tiny-method latency measurements on macOS, not estimates of application performance, iOS/Android results, or changes in allocation cost.

To reproduce, initialize the Hermes submodule and build `packages/react-nitro-hermes` in Release with SwiftPM. Pass the product directory containing `Hermes.o`, `HermesVM.o`, `HermesLLVH.o`, `HermesJSI.o`, `HermesDTOA.o`, `HermesIntl.o`, `HermesZip.o`, and `HermesRuntimeTypeInfo.o`:

```sh
python3 benchmarks/hybrid-function/run.py \
  --baseline-ref 9865cbd0b062f94a29d0432c2298831b759c5692 \
  --hermes-objects packages/react-nitro-hermes/.build/release \
  --iterations 1000000 --rounds 21
```

Use `DEVELOPER_DIR` to select an Xcode installation if necessary. `--hermes-package` accepts another checkout's `packages/react-nitro-hermes` directory when reusing its sources and built objects. Build products, compiler/environment details, and the result CSV are written to the ignored `.build` directory beside the benchmark.

Each run also verifies final typed/raw methods, properties, virtual diamond pointer adjustment, abstract/non-final subclass dispatch, rejection of foreign/null NativeState, argument count validation, and reentrant disposal. Add `--test-only` to skip timing, `--debug` to enable Nitro's debug checks, or `--sanitize --test-only` for ASan/UBSan checks on the harness and Nitro. The supplied Hermes object files remain their original release build.
