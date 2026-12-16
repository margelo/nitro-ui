# Reviewer-authored device check

The parent of this evidence commit is the tested head `1048fea3b99106b51aba1e5f5fba71e495d17a0c` from PR #1506. The comparison used `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c`.

From this branch in an isolated test environment:

```sh
git worktree add --detach ../focus-example 1048fea3b99106b51aba1e5f5fba71e495d17a0c
cp App.tsx ../focus-example/apps/example/src/App.tsx
(cd ../focus-example && git submodule update --init --recursive && bun install --frozen-lockfile)
(cd ../focus-example/apps/example && bun run nitro-ui android --release --build-only)
```

For iOS, use `bun run nitro-ui ios --release --build-only`. Install the built app on a fresh device. Install Maestro 2.13.0. Export `UI_PLAN="$(cat scenario.json)"`, `PROFILE=authored` and `PLAN_ID=ff2ae8794a117b29ae1247a6d0256d4a46fedddb0b7ccc41b2131bbb98e249f5`. Set `RUNNER_TEMP` and `EVIDENCE_DIR` to working directories and run `python3 device.py PLATFORM DEVICE authored 1048fea3b99106b51aba1e5f5fba71e495d17a0c` with `android` or `ios` and the target device ID. To compare the base, repeat against `935cbb78e65ce9f0ab20f979e0de5bc7a414ba0c`.

[Builds and device logs](https://github.com/margelo/nitro-ui/actions/runs/49651169589).
