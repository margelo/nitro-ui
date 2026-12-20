# Reviewer-authored device check

The parent of this evidence commit is the tested head `57edd2546c366d34046d25fade836b01604551fb` from PR #1565. The comparison used `a68c62d9030f0ab4b5534582045f0ab0f8babec2`.

From this branch in an isolated test environment:

```sh
git worktree add --detach ../focus-example 57edd2546c366d34046d25fade836b01604551fb
cp App.tsx ../focus-example/apps/example/src/App.tsx
(cd ../focus-example && git submodule update --init --recursive && bun install --frozen-lockfile)
(cd ../focus-example/apps/example && bun run nitro-ui android --release --build-only)
```

For iOS, use `bun run nitro-ui ios --release --build-only`. Install the built app on a fresh device. Install Maestro 2.13.0. Export `UI_PLAN="$(cat scenario.json)"`, `PROFILE=authored` and `PLAN_ID=32345dceaae5061ff6d97ed71f83b8de49da3f404c5191803d03adbf4551e5ff`. Set `RUNNER_TEMP` and `EVIDENCE_DIR` to working directories and run `python3 device.py PLATFORM DEVICE authored 57edd2546c366d34046d25fade836b01604551fb` with `android` or `ios` and the target device ID. To compare the base, repeat against `a68c62d9030f0ab4b5534582045f0ab0f8babec2`.

[Builds and device logs](https://github.com/margelo/nitro-ui/actions/runs/50598962636).
