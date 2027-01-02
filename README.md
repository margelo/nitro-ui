# Reviewer-authored device check

The parent of this evidence commit is the tested head `f97dbe71362752f99135da6dfe63af3bc3cf8a29` from PR #1023. The comparison used `4db5338685e6ff55a34872efd94e3d11b814833e`.

From this branch in an isolated test environment:

```sh
git worktree add --detach ../focus-example f97dbe71362752f99135da6dfe63af3bc3cf8a29
cp App.tsx ../focus-example/apps/example/src/App.tsx
(cd ../focus-example && git submodule update --init --recursive && bun install --frozen-lockfile)
(cd ../focus-example/apps/example && bun run nitro-ui android --release --build-only)
```

For iOS, use `bun run nitro-ui ios --release --build-only`. Install the built app on a fresh device. Install Maestro 2.13.0. Export `UI_PLAN="$(cat scenario.json)"`, `PROFILE=authored` and `PLAN_ID=d2f73bf03069d7559e243b89c4790b0e322651d4562fbec053deb3c07951375f`. Set `RUNNER_TEMP` and `EVIDENCE_DIR` to working directories and run `python3 device.py PLATFORM DEVICE authored f97dbe71362752f99135da6dfe63af3bc3cf8a29` with `android` or `ios` and the target device ID. To compare the base, repeat against `4db5338685e6ff55a34872efd94e3d11b814833e`.

[Builds and device logs](https://github.com/margelo/nitro-ui/actions/runs/53236255428).
