# Reviewer-authored device check

The parent of this evidence commit is the tested head `d63c18b29829f9bb56ac66c7303810ff74ef0461` from PR #970. The comparison used `77846d1f76127f5299903b752654e50d94bfb5ad`.

From this branch in an isolated test environment:

```sh
git worktree add --detach ../focus-example d63c18b29829f9bb56ac66c7303810ff74ef0461
cp App.tsx ../focus-example/apps/example/src/App.tsx
(cd ../focus-example && git submodule update --init --recursive && bun install --frozen-lockfile)
(cd ../focus-example/apps/example && bun run nitro-ui android --release --build-only)
```

For iOS, use `bun run nitro-ui ios --release --build-only`. Install the built app on a fresh device. Install Maestro 2.13.0. Export `UI_PLAN="$(cat scenario.json)"`, `PROFILE=authored` and `PLAN_ID=c70f30290c224ac6365156d3d98f0d8889cc3b94998fb5cbb6fd35c8efd0ff29`. Set `RUNNER_TEMP` and `EVIDENCE_DIR` to working directories and run `python3 device.py PLATFORM DEVICE authored d63c18b29829f9bb56ac66c7303810ff74ef0461` with `android` or `ios` and the target device ID. To compare the base, repeat against `77846d1f76127f5299903b752654e50d94bfb5ad`.

[Builds and device logs](https://github.com/margelo/nitro-ui/actions/runs/50803354561).
