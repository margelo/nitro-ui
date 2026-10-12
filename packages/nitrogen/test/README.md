Run the Swift callback tests from `packages/nitrogen`:

```sh
bun run test:swift
```

These tests require macOS and Xcode with Swift 6.4 or later. The runner uses the
selected Xcode toolchain and respects `DEVELOPER_DIR` when it is set.

The runner generates callback bindings, builds them with the local NitroModules
package, and runs Swift/C++ tests in a temporary directory. The tests check success
and error paths for scalar and Swift-native values, including custom callbacks.
