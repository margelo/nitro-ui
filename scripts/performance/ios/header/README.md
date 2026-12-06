# Large-title header collapse

This iOS Release fixture embeds the real renderer root in a UIKit navigation controller with a large title. Its React tree has 64 rows and subscribes to `useSafeAreaInsets`. A native display link drives eight collapse/expand cycles over 384 frames, after one warmup cycle. The same pinned PerformanceAnalytics `ThreadBenchmark` implementation used by the iOS layout fixture measures main-thread CPU and elapsed time. The final 250 ms of settling and its React commit are inside the measured window. Setup and the final settled-inset assertion are outside it.

Stage the same fixture in disposable baseline and candidate checkouts, then build each example with its Release configuration and a distinct bundle identifier:

```sh
bash scripts/performance/ios/header/build.sh ../baseline baseline ../baseline.app
bash scripts/performance/ios/header/build.sh ../candidate candidate ../candidate.app
```

Install both apps on one agent simulator, then capture one sample from each:

```sh
python3 scripts/performance/ios/header/run.py "$UDID" com.margelo.nitroui.performance.header.baseline ../results/baseline.json
python3 scripts/performance/ios/header/run.py "$UDID" com.margelo.nitroui.performance.header.candidate ../results/candidate.json
```

Each capture saves the SDK timings, a screenshot and a video. The fixture checks that the native top inset actually changed by at least 20 points and that the rendered inset matches the native value after settling. The final label also shows how many times the subscriber rendered. One sample per build is descriptive evidence, not a confidence interval or a physical-iPhone smoothness result. The fixed frame count makes elapsed time primarily the input cadence; main-thread CPU measures the work done during it.

Use `--touch --agent-device <simulator-name>` on both launches for continuous touch-driven scrolling. This optional mode requires the `agent-device` CLI. The driver prewarms its runner, waits for the fixture's warmup, then sends eight alternating 100-point drags lasting 1.5 seconds each. Measurement starts on the first native `scrollViewWillBeginDragging` and ends after the input batch and 250 ms of settling. The native report must record all eight drags, the actual observed frame count, a changing native inset and the final settled value. The same fixture's default programmatic mode remains a separate control; do not pool the two modes or treat endpoint-only programmatic changes as continuous touch input.

Use `--no-video` for paired repetitions after recording a representative pair. Keep the two warmup pairs and alternating AB/BA order used by the iOS Simulator performance suite; its first planned comparison is 16 measured pairs. Record the plan before collecting data, keep the same input batch in both arms and report CPU and elapsed-time uncertainty together. Do not mix recorded exploratory samples into the paired series.
