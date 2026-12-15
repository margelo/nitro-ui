# Reviewer-authored device check

The parent of this evidence commit is the tested head `3f2f5e4d8eceece15f8946985d40626537928486` from PR #975. The comparison used `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c`.

From this branch in an isolated test environment:

```sh
git worktree add --detach ../focus-example 3f2f5e4d8eceece15f8946985d40626537928486
cp App.tsx ../focus-example/apps/example/src/App.tsx
(cd ../focus-example && git submodule update --init --recursive && bun install --frozen-lockfile)
(cd ../focus-example/apps/example && bun run nitro-ui android --release --build-only)
```

For iOS, use `bun run nitro-ui ios --release --build-only`. Install the built app on a fresh device. Install Maestro 2.13.0. Export `UI_PLAN="$(cat scenario.json)"`, `PROFILE=authored` and `PLAN_ID=cbd51b4987f478f560ec490845bf60e51702061e33ffc1bd5c80648bebf85638`. Set `RUNNER_TEMP` and `EVIDENCE_DIR` to working directories and run `python3 device.py PLATFORM DEVICE authored 3f2f5e4d8eceece15f8946985d40626537928486` with `android` or `ios` and the target device ID. To compare the base, repeat against `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c`.

[Builds and device logs](https://github.com/margelo/nitro-ui/actions/runs/49599700755).
