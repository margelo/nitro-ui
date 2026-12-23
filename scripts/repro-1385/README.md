# Debugger reproductions for [#1385](https://github.com/margelo/nitro-ui/pull/1385)

On macOS with Bun 1.4.4 and Xcode command line tools, run this from the repository root.

```sh
bash scripts/repro-1385/run.sh
```

The script exports HEAD into a temporary directory, installs the locked dependencies with lifecycle scripts disabled, and runs all five checks. Pass a commit or branch name as the first argument to test another revision. The script exits with status 1 if any check fails. No simulator is required.

| Check | Expected | Observed on `e7f624c96` |
| --- | --- | --- |
| [Server switch](probe-switch.cpp) | Only A calls A's Cart handler | Both A and B get a result from A |
| [Release bundle](probe-release.mjs) | No handler stored | The Map retains a handler that can read the captured cache |
| [Native reply](probe-native.cpp) | Adding another blob after disconnect returns -1 | The same ticket accepts a second blob at index 1 |
| [CLI](probe-cli.mjs) | The three replies within 1 MiB succeed and the oversized reply fails immediately | The 1,048,575-byte reply times out with exit code 5 |
| [Background retry](probe-ios.mm) | Zero attempts after backgrounding | The scheduled retry calls open once |

The switch check models the order in iOS DevSession when B connects before its bundle loads. It exercises the C++ core with two in-memory transports. A change to the Swift loading order would require updating the model. The background check uses the Objective-C++ socket with stand-ins for UIKit's notification names and counts calls to open while the process is still running.

The Release check runs the generated production JavaScript in a VM with a Map that records writes for one test domain. The CLI check uses the real debugger hub and CLI with a simulated device on loopback.
