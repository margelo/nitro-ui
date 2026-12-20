# Reviewer-authored device check

The parent of this evidence commit is the tested head `ec829fc0fa8e4e34a2eeaf22d02f28010349bae7` from PR #1309. The comparison used `5f7ab2b223e80ba713054648a569b82134ea9e00`.

From this branch in an isolated test environment:

```sh
git worktree add --detach ../focus-example ec829fc0fa8e4e34a2eeaf22d02f28010349bae7
cp App.tsx ../focus-example/apps/example/src/App.tsx
(cd ../focus-example && git submodule update --init --recursive && bun install --frozen-lockfile)
(cd ../focus-example/apps/example && bun run nitro-ui android --release --build-only)
```

For iOS, use `bun run nitro-ui ios --release --build-only`. Install the built app on a fresh device. Install Maestro 2.13.0. Export `UI_PLAN="$(cat scenario.json)"`, `PROFILE=authored` and `PLAN_ID=3b1d880e344184c7f541a0aa1acd09ae55f5ecbc73847d1b61dd4b47198b6343`. Set `RUNNER_TEMP` and `EVIDENCE_DIR` to working directories and run `python3 device.py PLATFORM DEVICE authored ec829fc0fa8e4e34a2eeaf22d02f28010349bae7` with `android` or `ios` and the target device ID. To compare the base, repeat against `5f7ab2b223e80ba713054648a569b82134ea9e00`.

[Builds and device logs](https://github.com/margelo/nitro-ui/actions/runs/50599132004).
