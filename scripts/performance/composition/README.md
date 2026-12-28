# Composition-only TextInput changes

This Release fixture measures what a `TextInput` reports when the keyboard's composing range changes and the text does not. The screen is a `TextInput` holding `HANNO`, with `onTextChanged` and `onSelectionChanged` listeners that each set React state. A native driver marks the whole text as composing and then unmarks it, 64 times, one change per frame. The text never changes.

The report counts both kinds of notification during those 128 changes, and the main thread's CPU time over the same window.

## Files

- [entry.tsx](entry.tsx): the screen and its two counters.
- [SceneDelegate.swift](SceneDelegate.swift): the iOS driver. It calls `UITextField.setMarkedText(_:selectedRange:)` with the selected, unchanged text, then `unmarkText()`. Selecting the text first is a selection change of its own, so iOS reports 192 selection notifications where Android reports 128.
- [CompositionDriver.kt](CompositionDriver.kt): the Android driver. It calls `setComposingRegion` and `finishComposingText` on the input's own `InputConnection`, like an IME.
- [stage.py](stage.py): copies the three files above into a disposable checkout of the example app.
- [run.py](run.py): installs one build, runs it, prints the report and removes the app.

These are the calls an input method makes, not typing on a hardware or software keyboard.

## Compare a branch with its base

You need the [repository setup](../../../CONTRIBUTING.md#setup). Run from the root of the branch under test. `stage.py` overwrites example sources, so give it throwaway worktrees.

```sh
git fetch https://github.com/margelo/nitro-ui.git main
git worktree add --detach ../baseline "$(git merge-base HEAD FETCH_HEAD)"
git worktree add --detach ../candidate HEAD
for checkout in ../baseline ../candidate; do
  git -C "$checkout" submodule update --init --recursive
  python3 scripts/performance/composition/stage.py "$checkout"
  (cd "$checkout" && bun install)
done
```

### iOS Simulator

```sh
for checkout in ../baseline ../candidate; do
  (cd "$checkout/apps/example" && bun run nitro-ui ios --release --build-only)
done

UDID=$(xcrun simctl create "Composition benchmark" "iPhone 17 Pro")
xcrun simctl bootstatus "$UDID" -b
app="apps/example/.nitro/build/Build/Products/Release-iphonesimulator/NitroUI Example.app"
python3 scripts/performance/composition/run.py ios "$UDID" "../baseline/$app"
python3 scripts/performance/composition/run.py ios "$UDID" "../candidate/$app"
xcrun simctl delete "$UDID"
```

### Android

Start an arm64 emulator or connect an arm64 device with Android 10 or newer, and set `SERIAL` to its `adb devices` name. `run.py` installs and uninstalls `com.margelo.nitroui.example` on it.

```sh
for arm in baseline candidate; do
  (cd "../$arm/apps/example" && bun run android --release --build-only --abi arm64-v8a)
  metadata="../$arm/apps/example/.nitro/android/apks/release.json"
  cp "$(jq -er '.elements[0].outputFile' "$metadata")" "../composition-$arm.apk"
done
python3 scripts/performance/composition/run.py android "$SERIAL" ../composition-baseline.apk
python3 scripts/performance/composition/run.py android "$SERIAL" ../composition-candidate.apk
```

## Reading the result

A composition-only change should reach `onSelectionChanged` and leave `onTextChanged` alone, so `textNotifications` is the number to compare. The counts are deterministic.

Do not compare CPU time from single runs. Repeated runs of the same build on a simulator or emulator vary more than the two builds differ. The selection listener renders on every change in both builds, so this fixture shows fewer `onTextChanged` calls, not a faster screen.
