# Reviewer-authored device check

The parent of this evidence commit is the tested head `3f774f98f05c05bd449c44d3b918b95b48d26170` from PR #1468. The comparison used `4659c2346529155f62a10bb5fc16a7d7264568a7`.

From this branch in an isolated test environment:

```sh
git worktree add --detach ../focus-example 3f774f98f05c05bd449c44d3b918b95b48d26170
cp App.tsx ../focus-example/apps/example/src/App.tsx
(cd ../focus-example && git submodule update --init --recursive && bun install --frozen-lockfile)
(cd ../focus-example/apps/example && bun run nitro-ui android --release --build-only)
```

For iOS, use `bun run nitro-ui ios --release --build-only`. Install the built app on a fresh device. Install Maestro 2.13.0. Export `UI_PLAN="$(cat scenario.json)"`, `PROFILE=authored` and `PLAN_ID=1680d76f2fa6b930b287ad0b0457bce590418f57837e90b7b32cf6713394178e`. Set `RUNNER_TEMP` and `EVIDENCE_DIR` to working directories and run `python3 device.py PLATFORM DEVICE authored 3f774f98f05c05bd449c44d3b918b95b48d26170` with `android` or `ios` and the target device ID. To compare the base, repeat against `4659c2346529155f62a10bb5fc16a7d7264568a7`.

[Builds and device logs](https://github.com/margelo/nitro-ui/actions/runs/49288796773).
