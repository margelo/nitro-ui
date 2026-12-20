# Reviewer-authored device check

The parent of this evidence commit is the tested head `feb606c9749c1902e2b73c836fac3fa03f956a28` from PR #1570. The comparison used `77846d1f76127f5299903b752654e50d94bfb5ad`.

From this branch in an isolated test environment:

```sh
git worktree add --detach ../focus-example feb606c9749c1902e2b73c836fac3fa03f956a28
cp App.tsx ../focus-example/apps/example/src/App.tsx
(cd ../focus-example && git submodule update --init --recursive && bun install --frozen-lockfile)
(cd ../focus-example/apps/example && bun run nitro-ui android --release --build-only)
```

For iOS, use `bun run nitro-ui ios --release --build-only`. Install the built app on a fresh device. Install Maestro 2.13.0. Export `UI_PLAN="$(cat scenario.json)"`, `PROFILE=authored` and `PLAN_ID=10ca433efd655a6018f5db1ecfbad24526cf59f76777b5524a327c224acb1d41`. Set `RUNNER_TEMP` and `EVIDENCE_DIR` to working directories and run `python3 device.py PLATFORM DEVICE authored feb606c9749c1902e2b73c836fac3fa03f956a28` with `android` or `ios` and the target device ID. To compare the base, repeat against `77846d1f76127f5299903b752654e50d94bfb5ad`.

[Builds and device logs](https://github.com/margelo/nitro-ui/actions/runs/50679059516).
