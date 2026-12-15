# Reviewer-authored device check

The parent of this evidence commit is the tested head `d7e238ad2e7c22bc45c753763218fdb480406dbf` from PR #1496. The comparison used `08bd68dfbe22e18f895f4282a9ac5fd3ae8e7b34`.

From this branch in an isolated test environment:

```sh
git worktree add --detach ../focus-example d7e238ad2e7c22bc45c753763218fdb480406dbf
cp App.tsx ../focus-example/apps/example/src/App.tsx
(cd ../focus-example && git submodule update --init --recursive && bun install --frozen-lockfile)
(cd ../focus-example/apps/example && bun run nitro-ui android --release --build-only)
```

For iOS, use `bun run nitro-ui ios --release --build-only`. Install the built app on a fresh device. Install Maestro 2.13.0. Export `UI_PLAN="$(cat scenario.json)"`, `PROFILE=authored` and `PLAN_ID=2a0417658b5a99fbf4e293ef23139071d990d54c858b499e0b5cef9e28d1a41b`. Set `RUNNER_TEMP` and `EVIDENCE_DIR` to working directories and run `python3 device.py PLATFORM DEVICE authored d7e238ad2e7c22bc45c753763218fdb480406dbf` with `android` or `ios` and the target device ID. To compare the base, repeat against `08bd68dfbe22e18f895f4282a9ac5fd3ae8e7b34`.

[Builds and device logs](https://github.com/margelo/nitro-ui/actions/runs/49357361418).
