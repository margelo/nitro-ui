# Current-thread hardware counters

Enable `thread_counters` in **Android performance (ADC)** for a fixed 64-pair comparison. The standard Release APKs contain PerformanceAnalytics 0.2.1. The host requests named MMKV and React windows at launch, so both timing modes use the same signed APKs.

The fixture constructs a `ThreadBenchmark` around each workload and calls `end()` on the same thread. On supported Android devices the SDK reports CPU cycles and retired instructions for user-space execution, thread CPU time, elapsed time, OS thread ID and the time the hardware group was enabled and running. React's interval includes other work dispatched to that thread between rerenders.

Stage the APKs with the ordinary Release build instructions, then run the instrumented comparison on the leased device. The analysis requires full hardware-counter coverage in every measured window.

```sh
python3 scripts/performance/run.py --thread-counters --fixed --pairs 64 \
  --baseline ../baseline ../baseline.apk --candidate ../candidate ../candidate.apk \
  --output ../performance-run
python3 scripts/performance/thread-counters/analyze_fixed.py --markdown ../performance-run
```

Per-launch records retain the same `counters.mmkv` and `counters.render` fields as the original ADC study. [PerformanceAnalytics thread benchmarks](https://github.com/callstackincubator/performance-analytics/pull/5)

With the published 0.2.1 adapter and Android artifact, four positive-control pairs ran on native ARM64 ADC in Release. All 16 measured SDK windows had full hardware-counter coverage. This run checks the integration. The 64-pair calibration in the main README used the earlier prototype.
