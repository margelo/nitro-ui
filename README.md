# Reviewer-authored device check

The parent of this evidence commit is the tested head `1644c702e3cc7218cae217ec5ce9d8fe99735b8e` from PR #1496. The comparison used `893eac72391675337f9890c9fd693e237222a9cf`.

From this branch in an isolated test environment:

```sh
git worktree add --detach ../focus-example 1644c702e3cc7218cae217ec5ce9d8fe99735b8e
cp App.tsx ../focus-example/apps/example/src/App.tsx
(cd ../focus-example && git submodule update --init --recursive && bun install --frozen-lockfile)
(cd ../focus-example/apps/example && bun run nitro-ui android --release --build-only)
```

For iOS, use `bun run nitro-ui ios --release --build-only`. Install the built app on a fresh device. Install Maestro 2.13.0. Export `UI_PLAN="$(cat scenario.json)"`, `PROFILE=authored` and `PLAN_ID=8caccedd1ccf464b018c962bd25e70511915eb008f53a224f386b2f66f2509ef`. Set `RUNNER_TEMP` and `EVIDENCE_DIR` to working directories and run `python3 device.py PLATFORM DEVICE authored 1644c702e3cc7218cae217ec5ce9d8fe99735b8e` with `android` or `ios` and the target device ID. To compare the base, repeat against `893eac72391675337f9890c9fd693e237222a9cf`.

[Builds and device logs](https://github.com/margelo/nitro-ui/actions/runs/49897678302).
