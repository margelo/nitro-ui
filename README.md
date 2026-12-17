# Reviewer-authored device check

The parent of this evidence commit is the tested head `556dcbe34d0c6cb718d0b9541ed106fde400c0cb` from PR #1077. The comparison used `da1a895188e0110f54c3dd950fd57e74f027318a`.

From this branch in an isolated test environment:

```sh
git worktree add --detach ../focus-example 556dcbe34d0c6cb718d0b9541ed106fde400c0cb
cp App.tsx ../focus-example/apps/example/src/App.tsx
(cd ../focus-example && git submodule update --init --recursive && bun install --frozen-lockfile)
(cd ../focus-example/apps/example && bun run nitro-ui android --release --build-only)
```

For iOS, use `bun run nitro-ui ios --release --build-only`. Install the built app on a fresh device. Install Maestro 2.13.0. Export `UI_PLAN="$(cat scenario.json)"`, `PROFILE=authored` and `PLAN_ID=6d9d26800d294be8e16a99592d1b74e76a7eb4bd1eeb44f5abd0a16259c712a1`. Set `RUNNER_TEMP` and `EVIDENCE_DIR` to working directories and run `python3 device.py PLATFORM DEVICE authored 556dcbe34d0c6cb718d0b9541ed106fde400c0cb` with `android` or `ios` and the target device ID. To compare the base, repeat against `da1a895188e0110f54c3dd950fd57e74f027318a`.

[Builds and device logs](https://github.com/margelo/nitro-ui/actions/runs/49838862714).
