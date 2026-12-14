# Reviewer-authored device check

The parent of this evidence commit is the tested head `fb26994602228422d79d31828d12d62ace805f2d` from PR #1468. The comparison used `4659c2346529155f62a10bb5fc16a7d7264568a7`.

From this branch in an isolated test environment:

```sh
git worktree add --detach ../focus-example fb26994602228422d79d31828d12d62ace805f2d
cp App.tsx ../focus-example/apps/example/src/App.tsx
(cd ../focus-example && git submodule update --init --recursive && bun install --frozen-lockfile)
(cd ../focus-example/apps/example && bun run nitro-ui android --release --build-only)
```

For iOS, use `bun run nitro-ui ios --release --build-only`. Install the built app on a fresh device. Install Maestro 2.13.0. Export `UI_PLAN="$(cat scenario.json)"`, `PROFILE=authored` and `PLAN_ID=dca4bc0fc522e470e02483a5ec6265c27f5804ccee76520d7212e7c0a6070fc0`. Set `RUNNER_TEMP` and `EVIDENCE_DIR` to working directories and run `python3 device.py PLATFORM DEVICE authored fb26994602228422d79d31828d12d62ace805f2d` with `android` or `ios` and the target device ID. To compare the base, repeat against `4659c2346529155f62a10bb5fc16a7d7264568a7`.

[Builds and device logs](https://github.com/margelo/nitro-ui/actions/runs/49285389672).
