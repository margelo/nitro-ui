# Reviewer-authored device check

The parent of this evidence commit is the tested head `e64cb2927d993f0e4dd16517ad9763a3f5a8a714` from PR #1472. The comparison used `17e134b77c9c7903c9506ea83c9cf8186bc3e342`.

From this branch in an isolated test environment:

```sh
git worktree add --detach ../focus-example e64cb2927d993f0e4dd16517ad9763a3f5a8a714
cp App.tsx ../focus-example/apps/example/src/App.tsx
(cd ../focus-example && git submodule update --init --recursive && bun install --frozen-lockfile)
(cd ../focus-example/apps/example && bun run nitro-ui android --release --build-only)
```

For iOS, use `bun run nitro-ui ios --release --build-only`. Install the built app on a fresh device. Install Maestro 2.13.0. Export `UI_PLAN="$(cat scenario.json)"`, `PROFILE=authored` and `PLAN_ID=be1984de4b035ad8dc6fcad590c3ce1a788df281860b92cde2d67335783016e8`. Set `RUNNER_TEMP` and `EVIDENCE_DIR` to working directories and run `python3 device.py PLATFORM DEVICE authored e64cb2927d993f0e4dd16517ad9763a3f5a8a714` with `android` or `ios` and the target device ID. To compare the base, repeat against `17e134b77c9c7903c9506ea83c9cf8186bc3e342`.

[Builds and device logs](https://github.com/margelo/nitro-ui/actions/runs/49897475912).
