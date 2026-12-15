# Reviewer-authored device check

The parent of this evidence commit is the tested head `17e134b77c9c7903c9506ea83c9cf8186bc3e342` from PR #1468. The comparison used `61be7773ff4f0790d86ac421eaef0428494e8f76`.

From this branch in an isolated test environment:

```sh
git worktree add --detach ../focus-example 17e134b77c9c7903c9506ea83c9cf8186bc3e342
cp App.tsx ../focus-example/apps/example/src/App.tsx
(cd ../focus-example && git submodule update --init --recursive && bun install --frozen-lockfile)
(cd ../focus-example/apps/example && bun run nitro-ui android --release --build-only)
```

For iOS, use `bun run nitro-ui ios --release --build-only`. Install the built app on a fresh device. Install Maestro 2.13.0. Export `UI_PLAN="$(cat scenario.json)"`, `PROFILE=authored` and `PLAN_ID=16565a004ff7bf89711683ed2532c094a973e0814483d07287782f3a20e2fd87`. Set `RUNNER_TEMP` and `EVIDENCE_DIR` to working directories and run `python3 device.py PLATFORM DEVICE authored 17e134b77c9c7903c9506ea83c9cf8186bc3e342` with `android` or `ios` and the target device ID. To compare the base, repeat against `61be7773ff4f0790d86ac421eaef0428494e8f76`.

[Builds and device logs](https://github.com/margelo/nitro-ui/actions/runs/49310904962).
