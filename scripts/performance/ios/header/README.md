# Large-title header collapse

This iOS Release fixture embeds the real renderer root in a UIKit navigation controller with a large title. Its React tree has 64 rows and subscribes to `useSafeAreaInsets`. A native display link drives eight collapse/expand cycles over 384 frames, after one warmup cycle. The same pinned PerformanceAnalytics `ThreadBenchmark` implementation used by the iOS layout fixture measures main-thread CPU and elapsed time. The final 250 ms of settling and its React commit are inside the measured window. Setup and the final inset assertion are outside it.

## Files

- [entry.tsx](entry.tsx): the screen. A `ScrollView` with 64 rows and a `useSafeAreaInsets` subscriber whose label reads `inset:<top> render:<count>`. The count is the number of times React rendered it.
- [SceneDelegate.swift](SceneDelegate.swift): the navigation setup. `attachNavigation` puts the React root in a `UINavigationController` with `navigationBar.prefersLargeTitles = true` and `largeTitleDisplayMode = .always`, and registers the scroll view with `setContentScrollView(_:for:)`. The renderer has no stack option for large titles, so the fixture sets them in UIKit.
- [stage.py](stage.py) and [build.sh](build.sh): copy both files over the example app in a disposable checkout and build it for the simulator in Release.
- [run.py](run.py): launches one build, scrolls it and writes the JSON report. With `--touch` it sends the scripted drags.

## Compare a branch with its base

You need the [repository setup](../../../../CONTRIBUTING.md#setup) and, for touch drags, the [`agent-device`](https://www.npmjs.com/package/agent-device) CLI (`npm install -g agent-device`). Run from the root of the branch under test. `build.sh` overwrites example sources, so give it throwaway worktrees.

```sh
git fetch https://github.com/margelo/nitro-ui.git main
git worktree add --detach ../baseline "$(git merge-base HEAD FETCH_HEAD)"
git worktree add --detach ../candidate HEAD
for checkout in ../baseline ../candidate; do
  (cd "$checkout" && git submodule update --init --recursive && bun install)
done

bash scripts/performance/ios/header/build.sh ../baseline baseline ../header-apps/baseline.app
bash scripts/performance/ios/header/build.sh ../candidate candidate ../header-apps/candidate.app

UDID=$(xcrun simctl create "Header benchmark" "iPhone 17 Pro")
xcrun simctl bootstatus "$UDID" -b
xcrun simctl install "$UDID" ../header-apps/baseline.app
xcrun simctl install "$UDID" ../header-apps/candidate.app
```

Eight scripted drags (alternating up and down, 100 points over 1.5 seconds each):

```sh
for build in baseline candidate; do
  python3 scripts/performance/ios/header/run.py "$UDID" "com.margelo.nitroui.performance.header.$build" "../results/$build-touch.json" --touch --agent-device "Header benchmark"
done
```

Eight programmatic collapse/expand cycles over a fixed 384 frames, without `agent-device`:

```sh
for build in baseline candidate; do
  python3 scripts/performance/ios/header/run.py "$UDID" "com.margelo.nitroui.performance.header.$build" "../results/$build.json"
done
```

`finalLabel` in each report ends with the render count. Delete the simulator when done:

```sh
xcrun simctl delete "$UDID"
```

Each capture saves the SDK timings, a screenshot and a video. The fixture checks that the native top inset actually changed by at least 20 points and that the rendered inset matches either the native value after settling or the value from before the collapse. A build that keeps the collapse out of React layout renders the latter. The final label also shows how many times the subscriber rendered. One sample per build is descriptive evidence, not a confidence interval or a physical-iPhone smoothness result. The fixed frame count makes elapsed time primarily the input cadence; main-thread CPU measures the work done during it.

With `--touch`, the driver prewarms its runner, waits for the fixture's warmup, then sends the drags. Measurement starts on the first native `scrollViewWillBeginDragging` and ends after the input batch and 250 ms of settling. The native report must record all eight drags, the observed frame count, a changing native inset and the final rendered inset. The programmatic mode is a separate control; do not pool the two modes.

Use `--no-video` for paired repetitions after recording a representative pair. Keep the two warmup pairs and alternating AB/BA order used by the iOS Simulator performance suite; its first planned comparison is 16 measured pairs. Record the plan before collecting data, keep the same input batch in both arms and report CPU and elapsed-time uncertainty together. Do not mix recorded exploratory samples into the paired series.
