# Reviewer-authored device check

The parent of this evidence commit is the tested head `c5211134f8bc6b5ac0f0ed2b15a0c9a195d0180f` from PR #1033. The comparison used `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c`.

From this branch in an isolated test environment:

```sh
git worktree add --detach ../focus-example c5211134f8bc6b5ac0f0ed2b15a0c9a195d0180f
cp App.tsx ../focus-example/apps/example/src/App.tsx
(cd ../focus-example && git submodule update --init --recursive && bun install --frozen-lockfile)
(cd ../focus-example/apps/example && bun run nitro-ui android --release --build-only)
```

For iOS, use `bun run nitro-ui ios --release --build-only`. Install the built app on a fresh device. Install Maestro 2.13.0. Export `UI_PLAN="$(cat scenario.json)"`, `PROFILE=authored` and `PLAN_ID=1670d2ddf5144ff985869da318e06fdd4b7e2c83a7f4d0307a3a5602db772fec`. Set `RUNNER_TEMP` and `EVIDENCE_DIR` to working directories and run `python3 device.py PLATFORM DEVICE authored c5211134f8bc6b5ac0f0ed2b15a0c9a195d0180f` with `android` or `ios` and the target device ID. To compare the base, repeat against `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c`.

[Builds and device logs](https://github.com/margelo/nitro-ui/actions/runs/49724260638).
